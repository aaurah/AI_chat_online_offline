import { Router } from "express";
import {
  getProviderConfig,
  saveProviderConfig,
  testProviderConnection,
  listOllamaModels,
  pullOllamaModel,
  type Provider,
} from "../../lib/ai-provider";

const router = Router();

// GET /settings/provider
router.get("/provider", async (_req, res) => {
  const config = await getProviderConfig();
  res.json(config);
});

// PUT /settings/provider
router.put("/provider", async (req, res) => {
  const { provider, model, apiKey, ollamaUrl } = req.body as {
    provider?: string;
    model?: string;
    apiKey?: string;
    ollamaUrl?: string;
  };

  await saveProviderConfig({
    provider: provider as Provider | undefined,
    model,
    apiKey,
    ollamaUrl,
  });

  const config = await getProviderConfig();
  res.json(config);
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
    res.json([]); // Ollama not running — return empty list silently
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

export default router;
