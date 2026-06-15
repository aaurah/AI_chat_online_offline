import { Router } from "express";
import {
  getProviderConfig,
  saveProviderConfig,
  testProviderConnection,
  listOllamaModels,
  pullOllamaModel,
} from "../../lib/ai-provider.js";
import {
  listLocalModels,
  downloadLocalModel,
  deleteLocalModel,
  downloadStatus,
} from "../../lib/local-llm.js";

const router = Router();

// GET /settings/provider
router.get("/provider", async (_req, res) => {
  const config = await getProviderConfig();
  res.json(config);
});

// PUT /settings/provider
router.put("/provider", async (req, res) => {
  await saveProviderConfig(req.body);
  const updated = await getProviderConfig();
  res.json(updated);
});

// POST /settings/provider/test
router.post("/provider/test", async (_req, res) => {
  const result = await testProviderConnection();
  res.json(result);
});

// GET /settings/ollama/models
router.get("/ollama/models", async (_req, res) => {
  try {
    const models = await listOllamaModels();
    res.json(models);
  } catch {
    res.json([]);
  }
});

// POST /settings/ollama/pull
router.post("/ollama/pull", async (req, res) => {
  const { name } = req.body as { name?: string };
  if (!name) { res.json({ success: false, message: "Model name required" }); return; }
  try {
    const result = await pullOllamaModel(name);
    res.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    res.json({ success: false, message: `Ollama not reachable: ${msg}. Make sure Ollama is running and the URL is correct in settings.` });
  }
});

// GET /settings/local/models
router.get("/local/models", (_req, res) => {
  try {
    const models = listLocalModels();
    res.json(models);
  } catch {
    res.json([]);
  }
});

// DELETE /settings/local/models/:name
router.delete("/local/models/:name", (req, res) => {
  const result = deleteLocalModel(req.params.name);
  res.json(result);
});

// POST /settings/local/models/download — fire and forget, returns immediately
router.post("/local/models/download", (req, res) => {
  const { modelUrl } = req.body as { modelUrl?: string };
  if (!modelUrl) { res.status(400).json({ error: "modelUrl required" }); return; }

  const key = modelUrl;

  // If already running, just return current status
  const existing = downloadStatus.get(key);
  if (existing && !existing.done) {
    res.json({ started: true, already: true });
    return;
  }

  // Reset status and kick off background download immediately
  downloadStatus.set(key, { progress: 0, total: 0, done: false });

  downloadLocalModel(modelUrl).then((result) => {
    downloadStatus.set(key, {
      progress: result.success ? 1 : 0,
      total: 1,
      done: true,
      error: result.success ? undefined : result.message,
    });
  }).catch((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    downloadStatus.set(key, { progress: 0, total: 0, done: true, error: msg });
  });

  // Respond immediately — frontend polls /download-status
  res.json({ started: true });
});

// GET /settings/local/models/download-status — poll for progress
router.get("/local/models/download-status", (_req, res) => {
  const result: Record<string, { progress: number; total: number; done: boolean; pct: number; error?: string }> = {};
  for (const [key, val] of downloadStatus.entries()) {
    result[key] = {
      ...val,
      pct: val.total > 0 ? Math.round((val.progress / val.total) * 100) : (val.done ? 100 : 0),
    };
  }
  res.json(result);
});

export default router;
