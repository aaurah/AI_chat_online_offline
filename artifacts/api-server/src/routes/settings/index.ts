import { Router } from "express";
import {
  getProviderConfig,
  saveProviderConfig,
  testProviderConnection,
  listOllamaModels,
  pullOllamaModel,
  getAiName,
  setAiName,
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

// GET /settings/ai-name
router.get("/ai-name", async (_req, res) => {
  const name = await getAiName();
  res.json({ name });
});

// PUT /settings/ai-name
router.put("/ai-name", async (req, res) => {
  const { name } = req.body as { name?: string };
  if (!name?.trim()) { res.status(400).json({ error: "name required" }); return; }
  await setAiName(name);
  res.json({ name: name.trim() });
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
    res.json({ success: false, message: `Ollama not reachable: ${msg}` });
  }
});

// GET /settings/local/models
router.get("/local/models", (_req, res) => {
  try {
    res.json(listLocalModels());
  } catch {
    res.json([]);
  }
});

// DELETE /settings/local/models/:name
router.delete("/local/models/:name", (req, res) => {
  res.json(deleteLocalModel(req.params.name));
});

// POST /settings/local/models/download — fire and forget
router.post("/local/models/download", (req, res) => {
  const { modelUrl } = req.body as { modelUrl?: string };
  if (!modelUrl) { res.status(400).json({ error: "modelUrl required" }); return; }

  const existing = downloadStatus.get(modelUrl);
  if (existing && !existing.done) { res.json({ started: true, already: true }); return; }

  downloadStatus.set(modelUrl, { progress: 0, total: 0, done: false });

  downloadLocalModel(modelUrl).then((result) => {
    downloadStatus.set(modelUrl, {
      progress: result.success ? 1 : 0,
      total: 1,
      done: true,
      error: result.success ? undefined : result.message,
    });
  }).catch((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    downloadStatus.set(modelUrl, { progress: 0, total: 0, done: true, error: msg });
  });

  res.json({ started: true });
});

// GET /settings/local/models/download-status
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
