import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { db } from "@workspace/db";
import { settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { streamLocalResponse, listLocalModels } from "./local-llm.js";

export type Provider = "anthropic" | "openai" | "ollama" | "local";

export interface ProviderConfig {
  provider: Provider;
  model: string;
  apiKey?: string;
  ollamaUrl: string;
  hasApiKey: boolean;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const DEFAULT_MODELS: Record<Provider, string> = {
  anthropic: "claude-sonnet-4-6",
  openai: "gpt-4o-mini",
  ollama: "llama3.2",
  local: "",
};

export async function getProviderConfig(): Promise<ProviderConfig> {
  const rows = await db.select().from(settingsTable);
  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;

  const provider = (map["provider"] as Provider) ?? "local";
  const model = map["model"] ?? DEFAULT_MODELS[provider];
  const apiKey = map["api_key"] ?? undefined;
  const ollamaUrl = map["ollama_url"] ?? "http://localhost:11434";

  return { provider, model, apiKey, ollamaUrl, hasApiKey: !!apiKey };
}

async function upsertSetting(key: string, value: string) {
  await db
    .insert(settingsTable)
    .values({ key, value })
    .onConflictDoUpdate({ target: settingsTable.key, set: { value, updatedAt: new Date() } });
}

export async function saveProviderConfig(input: Partial<ProviderConfig> & { apiKey?: string }) {
  if (input.provider) await upsertSetting("provider", input.provider);
  if (input.model !== undefined) await upsertSetting("model", input.model);
  if (input.apiKey !== undefined) await upsertSetting("api_key", input.apiKey);
  if (input.ollamaUrl) await upsertSetting("ollama_url", input.ollamaUrl);
}

export async function streamAIResponse(
  messages: ChatMessage[],
  onChunk: (text: string) => void
): Promise<string> {
  const config = await getProviderConfig();
  let full = "";

  if (config.provider === "local") {
    return streamLocalResponse(messages, config.model, onChunk);

  } else if (config.provider === "anthropic") {
    if (!config.apiKey) throw new Error("No Anthropic API key configured");
    const client = new Anthropic({ apiKey: config.apiKey });
    const stream = client.messages.stream({
      model: config.model,
      max_tokens: 8192,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        full += event.delta.text;
        onChunk(event.delta.text);
      }
    }

  } else if (config.provider === "openai") {
    if (!config.apiKey) throw new Error("No OpenAI API key configured");
    const client = new OpenAI({ apiKey: config.apiKey });
    const stream = await client.chat.completions.create({
      model: config.model,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      stream: true,
    });
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content ?? "";
      if (text) { full += text; onChunk(text); }
    }

  } else if (config.provider === "ollama") {
    const client = new OpenAI({ baseURL: `${config.ollamaUrl}/v1`, apiKey: "ollama" });
    const stream = await client.chat.completions.create({
      model: config.model,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      stream: true,
    });
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content ?? "";
      if (text) { full += text; onChunk(text); }
    }
  }

  return full;
}

export async function testProviderConnection(): Promise<{ success: boolean; message: string }> {
  try {
    const config = await getProviderConfig();

    if (config.provider === "local") {
      const models = listLocalModels();
      if (models.length === 0) {
        return { success: false, message: "No local models installed yet. Download one below." };
      }
      const active = config.model ? models.find((m) => m.name === config.model) : models[0];
      return { success: true, message: `Local AI ready — using ${active?.name ?? models[0].name}` };

    } else if (config.provider === "anthropic") {
      if (!config.apiKey) return { success: false, message: "No Anthropic API key set" };
      const client = new Anthropic({ apiKey: config.apiKey });
      await client.messages.create({
        model: config.model,
        max_tokens: 10,
        messages: [{ role: "user", content: "hi" }],
      });
      return { success: true, message: `Connected to Anthropic (${config.model})` };

    } else if (config.provider === "openai") {
      if (!config.apiKey) return { success: false, message: "No OpenAI API key set" };
      const client = new OpenAI({ apiKey: config.apiKey });
      await client.chat.completions.create({
        model: config.model,
        messages: [{ role: "user", content: "hi" }],
        max_tokens: 10,
      });
      return { success: true, message: `Connected to OpenAI (${config.model})` };

    } else if (config.provider === "ollama") {
      const res = await fetch(`${config.ollamaUrl}/api/tags`);
      if (!res.ok) throw new Error(`Ollama returned ${res.status}`);
      return { success: true, message: `Connected to Ollama at ${config.ollamaUrl} (${config.model})` };
    }

    return { success: false, message: "Unknown provider" };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, message: msg };
  }
}

export async function listOllamaModels(): Promise<{ name: string; size: string; modified: string }[]> {
  const config = await getProviderConfig();
  const res = await fetch(`${config.ollamaUrl}/api/tags`);
  if (!res.ok) throw new Error(`Ollama returned ${res.status}`);
  const data = await res.json() as { models?: { name: string; size: number; modified_at: string }[] };
  return (data.models ?? []).map((m) => ({
    name: m.name,
    size: formatBytes(m.size),
    modified: m.modified_at,
  }));
}

export async function pullOllamaModel(name: string): Promise<{ success: boolean; message: string }> {
  const config = await getProviderConfig();
  const res = await fetch(`${config.ollamaUrl}/api/pull`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, stream: false }),
  });
  if (!res.ok) return { success: false, message: `Failed: ${res.status}` };
  return { success: true, message: `Model ${name} pulled successfully` };
}

function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${bytes} B`;
}
