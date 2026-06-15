import { getLlama, LlamaChatSession, createModelDownloader } from "node-llama-cpp";
import path from "path";
import fs from "fs";

export const MODELS_DIR = path.join("/home/runner/workspace", "models");

type LlamaInstance = Awaited<ReturnType<typeof getLlama>>;
type LlamaModelInstance = Awaited<ReturnType<LlamaInstance["loadModel"]>>;

let llamaInstance: LlamaInstance | null = null;
let loadedModelPath: string | null = null;
let loadedModel: LlamaModelInstance | null = null;

export const downloadStatus: Map<string, { progress: number; total: number; done: boolean; error?: string }> = new Map();

export function ensureModelsDir() {
  if (!fs.existsSync(MODELS_DIR)) fs.mkdirSync(MODELS_DIR, { recursive: true });
}

export function listLocalModels(): { name: string; size: string; path: string; bytes: number }[] {
  ensureModelsDir();
  return fs
    .readdirSync(MODELS_DIR)
    .filter((f) => f.endsWith(".gguf"))
    .map((f) => {
      const p = path.join(MODELS_DIR, f);
      const bytes = fs.statSync(p).size;
      return { name: f, size: formatBytes(bytes), path: p, bytes };
    })
    .sort((a, b) => b.bytes - a.bytes); // largest (best quality) first
}

/** Returns the name of the best available model (largest = most capable) */
export function bestLocalModel(): string | null {
  const models = listLocalModels();
  return models.length > 0 ? models[0].name : null;
}

async function getLlamaInstance(): Promise<LlamaInstance> {
  if (!llamaInstance) {
    llamaInstance = await getLlama({ gpu: undefined });
  }
  return llamaInstance;
}

async function ensureModel(modelName: string): Promise<LlamaModelInstance> {
  const modelPath = resolveModelPath(modelName);
  if (!fs.existsSync(modelPath)) throw new Error(`Model "${modelName}" not found. Download it from Settings → Local AI.`);
  if (loadedModelPath === modelPath && loadedModel) return loadedModel;

  const llama = await getLlamaInstance();
  if (loadedModel) {
    await loadedModel.dispose();
    loadedModel = null;
  }

  loadedModel = await llama.loadModel({ modelPath });
  loadedModelPath = modelPath;
  return loadedModel;
}

function resolveModelPath(nameOrPath: string): string {
  if (path.isAbsolute(nameOrPath)) return nameOrPath;
  const withExt = nameOrPath.endsWith(".gguf") ? nameOrPath : `${nameOrPath}.gguf`;
  return path.join(MODELS_DIR, withExt);
}

/**
 * Pre-loads the best available model into RAM so the first chat response is instant.
 * Called once at server startup — safe to call even if no models are downloaded.
 */
export async function warmupLocalModel(): Promise<void> {
  const best = bestLocalModel();
  if (!best) return;
  try {
    await ensureModel(best);
  } catch { /* non-fatal — just skip warmup */ }
}

export async function streamLocalResponse(
  messages: { role: "user" | "assistant"; content: string }[],
  modelName: string,
  onChunk: (text: string) => void
): Promise<string> {
  ensureModelsDir();

  const name = modelName || bestLocalModel();
  if (!name) throw new Error("No local models installed. Go to Settings → Local AI and download one.");

  const model = await ensureModel(name);
  const context = await model.createContext({ contextSize: 2048 });
  const session = new LlamaChatSession({
    contextSequence: context.getSequence(),
    systemPrompt:
      "You are a helpful, knowledgeable, and friendly AI assistant. Give clear, accurate, well-structured responses. Use markdown when helpful — bullet points, numbered lists, bold text, code blocks. Be concise but thorough.",
  });

  // Replay prior turns for conversation memory
  for (let i = 0; i < messages.length - 1; i++) {
    const m = messages[i];
    if (m.role === "user") {
      const next = messages[i + 1];
      if (next?.role === "assistant") {
        // Feed user turn silently, the model's past response follows naturally
        await session.prompt(m.content, { maxTokens: 1 });
      }
    }
  }

  let full = "";
  const last = messages[messages.length - 1];
  await session.prompt(last.content, {
    maxTokens: 1024,
    onTextChunk(chunk: string) {
      full += chunk;
      onChunk(chunk);
    },
  });

  await context.dispose();
  return full;
}

export async function downloadLocalModel(
  modelUrl: string
): Promise<{ success: boolean; message: string; name?: string }> {
  ensureModelsDir();

  const key = modelUrl;
  downloadStatus.set(key, { progress: 0, total: 0, done: false });

  try {
    const downloader = await createModelDownloader({
      modelUrl,
      dirPath: MODELS_DIR,
      onProgress: ({ downloadedSize, totalSize }) => {
        downloadStatus.set(key, { progress: downloadedSize, total: totalSize ?? 0, done: false });
      },
    });

    const totalSize = downloader.totalSize;
    downloadStatus.set(key, { progress: 0, total: totalSize ?? 0, done: false });

    await downloader.download();
    const name = path.basename(downloader.entrypointFilePath);
    downloadStatus.set(key, { progress: totalSize ?? 1, total: totalSize ?? 1, done: true });
    return { success: true, message: `Downloaded ${name}`, name };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    downloadStatus.set(key, { progress: 0, total: 0, done: true, error: msg });
    return { success: false, message: `Download failed: ${msg}` };
  }
}

export function deleteLocalModel(name: string): { success: boolean; message: string } {
  const modelPath = path.join(MODELS_DIR, name);
  if (!fs.existsSync(modelPath)) return { success: false, message: "Model not found" };
  fs.unlinkSync(modelPath);
  if (loadedModelPath === modelPath) {
    loadedModel?.dispose();
    loadedModel = null;
    loadedModelPath = null;
  }
  return { success: true, message: `Deleted ${name}` };
}

function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${bytes} B`;
}
