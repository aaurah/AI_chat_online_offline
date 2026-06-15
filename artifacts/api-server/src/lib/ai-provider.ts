import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { db } from "@workspace/db";
import { settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { streamLocalResponse, listLocalModels, bestLocalModel } from "./local-llm.js";
import type { Attachment } from "@workspace/db";

export type Provider = "anthropic" | "openai" | "ollama" | "local";

export interface ProviderConfig {
  provider: Provider;
  model: string;
  apiKey?: string;
  ollamaUrl: string;
  hasApiKey: boolean;
  aiName: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  attachments?: Attachment[] | null;
}

const DEFAULT_MODELS: Record<Provider, string> = {
  anthropic: "claude-sonnet-4-6",
  openai: "gpt-4o-mini",
  ollama: "llama3.2",
  local: "",
};

async function upsertSetting(key: string, value: string) {
  await db
    .insert(settingsTable)
    .values({ key, value })
    .onConflictDoUpdate({ target: settingsTable.key, set: { value, updatedAt: new Date() } });
}

async function getSettingsMap(): Promise<Record<string, string>> {
  const rows = await db.select().from(settingsTable);
  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;
  return map;
}

export async function getProviderConfig(): Promise<ProviderConfig> {
  const map = await getSettingsMap();
  const provider = (map["provider"] as Provider) ?? "local";
  return {
    provider,
    model: map["model"] ?? DEFAULT_MODELS[provider],
    apiKey: map["api_key"] ?? undefined,
    ollamaUrl: map["ollama_url"] ?? "http://localhost:11434",
    hasApiKey: !!map["api_key"],
    aiName: map["ai_name"] ?? "ARIA",
  };
}

export async function saveProviderConfig(input: Partial<ProviderConfig> & { apiKey?: string }) {
  if (input.provider) await upsertSetting("provider", input.provider);
  if (input.model !== undefined) await upsertSetting("model", input.model);
  if (input.apiKey !== undefined) await upsertSetting("api_key", input.apiKey);
  if (input.ollamaUrl) await upsertSetting("ollama_url", input.ollamaUrl);
  if (input.aiName !== undefined) await upsertSetting("ai_name", input.aiName);
}

export async function getAiName(): Promise<string> {
  const map = await getSettingsMap();
  return map["ai_name"] ?? "ARIA";
}

export async function setAiName(name: string): Promise<void> {
  await upsertSetting("ai_name", name.trim() || "ARIA");
}

// ── Vision helpers ─────────────────────────────────────────────────────────────

function buildAnthropicContent(text: string, attachments?: Attachment[] | null): Anthropic.MessageParam["content"] {
  if (!attachments?.length) return text;
  const blocks: Anthropic.ContentBlockParam[] = attachments.map((a) => ({
    type: "image",
    source: {
      type: "base64",
      media_type: a.mediaType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
      data: a.data,
    },
  }));
  blocks.push({ type: "text", text });
  return blocks;
}

function buildOpenAIContent(text: string, attachments?: Attachment[] | null): OpenAI.Chat.ChatCompletionContentPart[] | string {
  if (!attachments?.length) return text;
  const parts: OpenAI.Chat.ChatCompletionContentPart[] = attachments.map((a) => ({
    type: "image_url",
    image_url: { url: `data:${a.mediaType};base64,${a.data}` },
  }));
  parts.push({ type: "text", text });
  return parts;
}

// ── Core streaming ─────────────────────────────────────────────────────────────

async function streamCloudProvider(
  config: ProviderConfig,
  messages: ChatMessage[],
  onChunk: (text: string) => void
): Promise<string> {
  let full = "";

  if (config.provider === "anthropic") {
    if (!config.apiKey) throw new Error("No Anthropic API key configured.");
    const client = new Anthropic({ apiKey: config.apiKey });
    const stream = client.messages.stream({
      model: config.model,
      max_tokens: 8192,
      messages: messages.map((m) => ({
        role: m.role,
        content: buildAnthropicContent(m.content, m.attachments),
      })),
    });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        full += event.delta.text;
        onChunk(event.delta.text);
      }
    }

  } else if (config.provider === "openai") {
    if (!config.apiKey) throw new Error("No OpenAI API key configured.");
    const client = new OpenAI({ apiKey: config.apiKey });
    const stream = await client.chat.completions.create({
      model: config.model,
      messages: messages.map((m) => {
        if (m.role === "user") {
          return { role: "user" as const, content: buildOpenAIContent(m.content, m.attachments) };
        }
        return { role: "assistant" as const, content: m.content };
      }),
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
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content, // Ollama vision depends on model; send text only for reliability
      })),
      stream: true,
    });
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content ?? "";
      if (text) { full += text; onChunk(text); }
    }
  }

  return full;
}

export async function streamAIResponse(
  messages: ChatMessage[],
  onChunk: (text: string) => void
): Promise<string> {
  const config = await getProviderConfig();

  // Local AI — strip image data, add a notice if images were attached
  if (config.provider === "local") {
    const hasImages = messages.some((m) => m.attachments?.length);
    const textMessages = messages.map((m) => ({ role: m.role, content: m.content }));
    if (hasImages) {
      const notice = "> 📷 *Image analysis is not supported by the local AI model. Responding to text only.*\n\n";
      onChunk(notice);
      return notice + await streamLocalResponse(textMessages, config.model, onChunk);
    }
    return streamLocalResponse(textMessages, config.model, onChunk);
  }

  // Cloud providers — attempt first, then fall back to local if available
  try {
    return await streamCloudProvider(config, messages, onChunk);
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    const localModel = bestLocalModel();

    if (localModel) {
      const notice = `> ⚠️ **${config.provider} unavailable** (${errMsg.slice(0, 80)}). Falling back to local AI.\n\n`;
      onChunk(notice);
      const textMessages = messages.map((m) => ({ role: m.role, content: m.content }));
      return notice + await streamLocalResponse(textMessages, localModel, onChunk);
    }

    throw err;
  }
}

// ── Provider test ──────────────────────────────────────────────────────────────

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
      await client.messages.create({ model: config.model, max_tokens: 10, messages: [{ role: "user", content: "hi" }] });
      return { success: true, message: `Connected to Anthropic (${config.model})` };

    } else if (config.provider === "openai") {
      if (!config.apiKey) return { success: false, message: "No OpenAI API key set" };
      const client = new OpenAI({ apiKey: config.apiKey });
      await client.chat.completions.create({ model: config.model, messages: [{ role: "user", content: "hi" }], max_tokens: 10 });
      return { success: true, message: `Connected to OpenAI (${config.model})` };

    } else if (config.provider === "ollama") {
      const res = await fetch(`${config.ollamaUrl}/api/tags`);
      if (!res.ok) throw new Error(`Ollama returned ${res.status}`);
      return { success: true, message: `Connected to Ollama at ${config.ollamaUrl} (${config.model})` };
    }

    return { success: false, message: "Unknown provider" };
  } catch (err: unknown) {
    return { success: false, message: err instanceof Error ? err.message : String(err) };
  }
}

// ── Ollama helpers ─────────────────────────────────────────────────────────────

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
