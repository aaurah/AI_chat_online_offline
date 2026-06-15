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
    res.json([]);
  }
});

// POST /settings/ollama/pull
router.post("/ollama/pull", async (req, res) => {
  const { name } = req.body as { name?: string };
  if (!name) { res.status(400).json({ success: false, message: "name required" }); return; }
  const result = await pullOllamaModel(name);
  res.json(result);
});

export default router;
