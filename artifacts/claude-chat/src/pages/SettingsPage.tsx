import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Check, X, RefreshCw, Download, Cpu, Key, Globe, Zap, Trash2, Server, Sparkles } from "lucide-react";
import { useAiName } from "@/hooks/use-ai-name";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  useGetProviderSettings,
  useUpdateProviderSettings,
  useTestProviderConnection,
  useListOllamaModels,
  usePullOllamaModel,
  useListLocalModels,
  useDeleteLocalModel,
  getGetProviderSettingsQueryKey,
  getListLocalModelsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

type Provider = "local" | "anthropic" | "openai" | "ollama";

const PROVIDER_MODELS: Record<Provider, string[]> = {
  local: [],
  anthropic: ["claude-opus-4-8", "claude-sonnet-4-6", "claude-haiku-4-5"],
  openai: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"],
  ollama: ["llama3.2", "llama3.1", "mistral", "gemma2", "phi3", "codellama", "deepseek-r1"],
};

const PROVIDER_LABELS: Record<Provider, { name: string; desc: string; icon: string; badge?: string }> = {
  local: { name: "Local AI (Built-in)", desc: "Runs Llama, Gemma, Qwen on this server — no API key, fully offline", icon: "🖥", badge: "FREE" },
  anthropic: { name: "Anthropic Claude", desc: "Claude Sonnet, Opus, Haiku — online", icon: "A" },
  openai: { name: "OpenAI", desc: "GPT-4o, GPT-4 Turbo — online", icon: "O" },
  ollama: { name: "Ollama (External)", desc: "Connect to your own Ollama server", icon: "L" },
};

const LOCAL_MODELS = [
  // ── Small (< 2 GB) ──────────────────────────────────────
  {
    tier: "Small",
    label: "Qwen 2.5 — 0.5B",
    desc: "Fastest, lowest memory",
    modelUrl: "hf:Qwen/Qwen2.5-0.5B-Instruct-GGUF/qwen2.5-0.5b-instruct-q4_k_m.gguf",
    fileName: "qwen2.5-0.5b-instruct-q4_k_m.gguf",
    size: "~350 MB",
    ram: "~1 GB RAM",
    badge: "",
  },
  {
    tier: "Small",
    label: "Qwen 2.5 — 1.5B",
    desc: "Great quality/speed ratio",
    modelUrl: "hf:Qwen/Qwen2.5-1.5B-Instruct-GGUF/qwen2.5-1.5b-instruct-q4_k_m.gguf",
    fileName: "qwen2.5-1.5b-instruct-q4_k_m.gguf",
    size: "~900 MB",
    ram: "~2 GB RAM",
    badge: "Recommended",
  },
  {
    tier: "Small",
    label: "Gemma 2 — 2B  (Google)",
    desc: "Punches above its weight",
    modelUrl: "hf:bartowski/gemma-2-2b-it-GGUF/gemma-2-2b-it-Q4_K_M.gguf",
    fileName: "gemma-2-2b-it-Q4_K_M.gguf",
    size: "~1.5 GB",
    ram: "~3 GB RAM",
    badge: "",
  },
  {
    tier: "Small",
    label: "Phi-3.5 Mini  (Microsoft)",
    desc: "Efficient reasoning model",
    modelUrl: "hf:bartowski/Phi-3.5-mini-instruct-GGUF/Phi-3.5-mini-instruct-Q4_K_M.gguf",
    fileName: "Phi-3.5-mini-instruct-Q4_K_M.gguf",
    size: "~2.2 GB",
    ram: "~3.5 GB RAM",
    badge: "",
  },
  {
    tier: "Small",
    label: "Llama 3.2 — 3B  (Meta)",
    desc: "Solid all-rounder",
    modelUrl: "hf:bartowski/Llama-3.2-3B-Instruct-GGUF/Llama-3.2-3B-Instruct-Q4_K_M.gguf",
    fileName: "Llama-3.2-3B-Instruct-Q4_K_M.gguf",
    size: "~2.0 GB",
    ram: "~3 GB RAM",
    badge: "",
  },
  // ── Medium (4–6 GB) ──────────────────────────────────────
  {
    tier: "Medium",
    label: "Mistral 7B v0.3",
    desc: "Strong reasoning & writing",
    modelUrl: "hf:bartowski/Mistral-7B-Instruct-v0.3-GGUF/Mistral-7B-Instruct-v0.3-Q4_K_M.gguf",
    fileName: "Mistral-7B-Instruct-v0.3-Q4_K_M.gguf",
    size: "~4.4 GB",
    ram: "~6 GB RAM",
    badge: "",
  },
  {
    tier: "Medium",
    label: "Qwen 2.5 — 7B",
    desc: "Top small-7B benchmark scores",
    modelUrl: "hf:bartowski/Qwen2.5-7B-Instruct-GGUF/Qwen2.5-7B-Instruct-Q4_K_M.gguf",
    fileName: "Qwen2.5-7B-Instruct-Q4_K_M.gguf",
    size: "~4.7 GB",
    ram: "~6 GB RAM",
    badge: "Best 7B",
  },
  {
    tier: "Medium",
    label: "Llama 3.1 — 8B  (Meta)",
    desc: "Meta's flagship small model",
    modelUrl: "hf:bartowski/Meta-Llama-3.1-8B-Instruct-GGUF/Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf",
    fileName: "Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf",
    size: "~4.9 GB",
    ram: "~6.5 GB RAM",
    badge: "",
  },
  {
    tier: "Medium",
    label: "DeepSeek-R1 7B  (distilled)",
    desc: "Reasoning-tuned, great for math/code",
    modelUrl: "hf:bartowski/DeepSeek-R1-Distill-Qwen-7B-GGUF/DeepSeek-R1-Distill-Qwen-7B-Q4_K_M.gguf",
    fileName: "DeepSeek-R1-Distill-Qwen-7B-Q4_K_M.gguf",
    size: "~4.7 GB",
    ram: "~6 GB RAM",
    badge: "Best Coder",
  },
  {
    tier: "Medium",
    label: "Gemma 2 — 9B  (Google)",
    desc: "Highly capable conversational AI",
    modelUrl: "hf:bartowski/gemma-2-9b-it-GGUF/gemma-2-9b-it-Q4_K_M.gguf",
    fileName: "gemma-2-9b-it-Q4_K_M.gguf",
    size: "~5.8 GB",
    ram: "~7.5 GB RAM",
    badge: "",
  },
  // ── Large (9 GB+) ────────────────────────────────────────
  {
    tier: "Large",
    label: "Qwen 2.5 — 14B",
    desc: "Near GPT-4 quality on many tasks",
    modelUrl: "hf:bartowski/Qwen2.5-14B-Instruct-GGUF/Qwen2.5-14B-Instruct-Q4_K_M.gguf",
    fileName: "Qwen2.5-14B-Instruct-Q4_K_M.gguf",
    size: "~9.3 GB",
    ram: "~12 GB RAM",
    badge: "Most Capable",
  },
  {
    tier: "Large",
    label: "DeepSeek-R1 14B  (distilled)",
    desc: "Best local reasoning model",
    modelUrl: "hf:bartowski/DeepSeek-R1-Distill-Qwen-14B-GGUF/DeepSeek-R1-Distill-Qwen-14B-Q4_K_M.gguf",
    fileName: "DeepSeek-R1-Distill-Qwen-14B-Q4_K_M.gguf",
    size: "~9.3 GB",
    ram: "~12 GB RAM",
    badge: "",
  },
  {
    tier: "Large",
    label: "Llama 3.3 — 70B  (Q2, Meta)",
    desc: "Flagship quality — slow generation",
    modelUrl: "hf:bartowski/Llama-3.3-70B-Instruct-GGUF/Llama-3.3-70B-Instruct-IQ2_M.gguf",
    fileName: "Llama-3.3-70B-Instruct-IQ2_M.gguf",
    size: "~25 GB",
    ram: "~32 GB RAM",
    badge: "",
  },
];

const POPULAR_OLLAMA_MODELS = [
  { name: "llama3.2", size: "2.0 GB", desc: "Meta Llama 3.2 — fast & capable" },
  { name: "mistral", size: "4.1 GB", desc: "Mistral 7B — great reasoning" },
  { name: "gemma2", size: "5.4 GB", desc: "Google Gemma 2 — balanced" },
  { name: "phi3", size: "2.3 GB", desc: "Microsoft Phi-3 — efficient" },
  { name: "deepseek-r1", size: "4.7 GB", desc: "DeepSeek R1 — strong coder" },
  { name: "codellama", size: "3.8 GB", desc: "Meta Code Llama — coding focus" },
];

type DownloadState = { progress: number; done: boolean; error?: string };

export default function SettingsPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { name: aiName, setName: setAiNameRemote } = useAiName();

  const { data: settings, isLoading } = useGetProviderSettings();
  const updateSettings = useUpdateProviderSettings();
  const testConnection = useTestProviderConnection();
  const { data: ollamaModels } = useListOllamaModels();
  const pullModel = usePullOllamaModel();
  const { data: localModels, refetch: refetchLocalModels } = useListLocalModels();
  const deleteLocalModel = useDeleteLocalModel();

  const [provider, setProvider] = useState<Provider>("local");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [ollamaUrl, setOllamaUrl] = useState("http://localhost:11434");
  const [aiNameInput, setAiNameInput] = useState(aiName);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [pullingModel, setPullingModel] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<Record<string, DownloadState>>({});

  useEffect(() => { setAiNameInput(aiName); }, [aiName]);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (settings) {
      setProvider((settings.provider as Provider) ?? "local");
      setModel(settings.model ?? "");
      setOllamaUrl(settings.ollamaUrl ?? "http://localhost:11434");
    }
  }, [settings]);

  // Poll download status while any download is active
  useEffect(() => {
    const hasActive = Object.values(downloads).some((d) => !d.done);
    if (!hasActive) {
      if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
      return;
    }
    if (pollRef.current) return;
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch("/api/settings/local/models/download-status");
        const data = await res.json() as Record<string, { pct: number; done: boolean; error?: string }>;
        setDownloads((prev) => {
          const next = { ...prev };
          for (const [key, val] of Object.entries(data)) {
            if (!next[key]) continue;
            const wasRunning = !next[key].done;
            next[key] = { progress: val.pct, done: val.done, error: val.error };
            // Trigger side effects only on transition to done
            if (wasRunning && val.done) {
              if (!val.error) {
                setTimeout(() => {
                  refetchLocalModels();
                  queryClient.invalidateQueries({ queryKey: getListLocalModelsQueryKey() });
                  toast({ title: "✅ Model ready!", description: "Download complete. Select it above and chat." });
                }, 0);
              } else {
                setTimeout(() => {
                  toast({ title: "Download failed", description: val.error, variant: "destructive" });
                }, 0);
              }
            }
          }
          return next;
        });
      } catch { /* ignore */ }
    }, 2000);
    return () => { if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; } };
  }, [downloads, refetchLocalModels, queryClient, toast]);

  const handleSave = async () => {
    await updateSettings.mutateAsync({
      data: { provider, model, apiKey: apiKey || undefined, ollamaUrl },
    });
    queryClient.invalidateQueries({ queryKey: getGetProviderSettingsQueryKey() });
    setApiKey("");
    toast({ title: "Settings saved", description: `Using ${PROVIDER_LABELS[provider].name}` });
  };

  const handleTest = async () => {
    setTestResult(null);
    const result = await testConnection.mutateAsync();
    setTestResult(result);
  };

  const handlePull = async (modelName: string) => {
    setPullingModel(modelName);
    try {
      const result = await pullModel.mutateAsync({ data: { name: modelName } });
      toast({
        title: result.success ? "Model pulled" : "Pull failed",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });
    } finally {
      setPullingModel(null);
    }
  };

  const handleDownloadLocal = async (modelUrl: string) => {
    if (downloads[modelUrl] && !downloads[modelUrl].done) return;

    // Mark as started — polling effect will take over
    setDownloads((d) => ({ ...d, [modelUrl]: { progress: 0, done: false } }));

    try {
      const res = await fetch("/api/settings/local/models/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelUrl }),
      });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      // Download is running in background — poll effect will update progress
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setDownloads((d) => ({ ...d, [modelUrl]: { progress: 0, done: true, error: msg } }));
      toast({ title: "Failed to start download", description: msg, variant: "destructive" });
    }
  };

  const handleDeleteLocal = async (name: string) => {
    await deleteLocalModel.mutateAsync({ name });
    refetchLocalModels();
    queryClient.invalidateQueries({ queryKey: getListLocalModelsQueryKey() });
    toast({ title: "Model deleted", description: name });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="animate-pulse text-muted-foreground text-sm">Loading settings…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="border-b border-border sticky top-0 bg-background/95 backdrop-blur z-10">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/")} className="text-muted-foreground hover:text-foreground shrink-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="font-semibold text-base">AI Settings</h1>
            <p className="text-xs text-muted-foreground">Configure your personal AI assistant</p>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">

        {/* AI Name */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="h-4 w-4 text-primary" />
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Your AI's Name</h2>
          </div>
          <div className="flex gap-2">
            <Input
              value={aiNameInput}
              onChange={(e) => setAiNameInput(e.target.value)}
              placeholder="e.g. ARIA, Nova, Sage…"
              className="h-10 text-sm"
              maxLength={20}
              onKeyDown={(e) => { if (e.key === "Enter") { setAiNameRemote(aiNameInput); toast({ title: `AI renamed to ${aiNameInput || "ARIA"}` }); } }}
            />
            <Button
              variant="outline"
              className="shrink-0"
              onClick={() => { setAiNameRemote(aiNameInput); toast({ title: `AI renamed to "${aiNameInput || "ARIA"}"` }); }}
            >
              Save name
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">This name appears throughout the app. Default: <strong>ARIA</strong>.</p>
        </section>

        {/* Provider Selection */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Cpu className="h-4 w-4 text-primary" />
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Select Provider</h2>
          </div>
          <div className="grid gap-3">
            {(Object.keys(PROVIDER_LABELS) as Provider[]).map((p) => (
              <button
                key={p}
                onClick={() => { setProvider(p); setModel(PROVIDER_MODELS[p][0] ?? ""); setTestResult(null); }}
                className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all ${
                  provider === p ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border hover:border-primary/40 hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                    provider === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}>
                    {PROVIDER_LABELS[p].icon}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{PROVIDER_LABELS[p].name}</span>
                      {PROVIDER_LABELS[p].badge && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400">
                          {PROVIDER_LABELS[p].badge}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">{PROVIDER_LABELS[p].desc}</div>
                  </div>
                  {provider === p && <Check className="h-4 w-4 text-primary shrink-0" />}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Model Selection (not for local — models auto-detected) */}
        {provider !== "local" && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Zap className="h-4 w-4 text-primary" />
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Model</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PROVIDER_MODELS[provider].map((m) => (
                <button
                  key={m}
                  onClick={() => setModel(m)}
                  className={`px-3 py-2.5 rounded-lg border text-sm text-left transition-all ${
                    model === m ? "border-primary bg-primary/5 text-foreground font-medium" : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="mt-3">
              <Label className="text-xs text-muted-foreground mb-1 block">Or enter a custom model name</Label>
              <Input value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. llama3.2:latest" className="h-9 text-sm" />
            </div>
          </section>
        )}

        {/* API Key */}
        {(provider === "anthropic" || provider === "openai") && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Key className="h-4 w-4 text-primary" />
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">API Key</h2>
            </div>
            <Input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={settings?.hasApiKey ? "Key saved — enter new key to replace" : `Enter your ${provider === "anthropic" ? "Anthropic" : "OpenAI"} API key`}
              className="h-9 text-sm font-mono"
            />
            {settings?.hasApiKey && (
              <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                <Check className="h-3 w-3" /> API key is saved.
              </p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              {provider === "anthropic" ? "Get key at console.anthropic.com → API Keys" : "Get key at platform.openai.com → API keys"}
            </p>
          </section>
        )}

        {/* Ollama URL */}
        {provider === "ollama" && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Globe className="h-4 w-4 text-primary" />
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Ollama Server URL</h2>
            </div>
            <Input value={ollamaUrl} onChange={(e) => setOllamaUrl(e.target.value)} placeholder="http://localhost:11434" className="h-9 text-sm font-mono" />
            <p className="text-xs text-muted-foreground mt-2">Point to a machine running <code>ollama serve</code>.</p>
          </section>
        )}

        {/* Save & Test */}
        <section className="flex items-center gap-3 pt-2">
          <Button onClick={handleSave} disabled={updateSettings.isPending} className="flex-1">
            {updateSettings.isPending ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Check className="h-4 w-4 mr-2" />}
            Save Settings
          </Button>
          <Button variant="outline" onClick={handleTest} disabled={testConnection.isPending}>
            {testConnection.isPending && <RefreshCw className="h-4 w-4 animate-spin mr-2" />}
            Test Connection
          </Button>
        </section>

        {testResult && (
          <div className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${
            testResult.success ? "bg-green-50 border-green-200 text-green-800 dark:bg-green-900/20 dark:border-green-800 dark:text-green-300"
              : "bg-red-50 border-red-200 text-red-800 dark:bg-red-900/20 dark:border-red-800 dark:text-red-300"
          }`}>
            {testResult.success ? <Check className="h-4 w-4 mt-0.5 shrink-0" /> : <X className="h-4 w-4 mt-0.5 shrink-0" />}
            {testResult.message}
          </div>
        )}

        {/* ─── LOCAL AI SECTION ─── */}
        {provider === "local" && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Server className="h-4 w-4 text-primary" />
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Built-in AI Models</h2>
            </div>

            {/* Installed models */}
            {localModels && localModels.length > 0 && (
              <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-200 dark:border-green-800">
                <p className="text-xs font-medium text-green-700 dark:text-green-400 mb-3 flex items-center gap-1">
                  <Check className="h-3 w-3" /> Installed — ready to chat
                </p>
                <div className="space-y-2">
                  {localModels.map((m) => (
                    <div key={m.name} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          onClick={() => setModel(m.name)}
                          className={`text-xs font-mono truncate px-2 py-1 rounded border transition-all ${
                            model === m.name ? "border-primary bg-primary/5 text-primary font-semibold" : "border-transparent text-foreground hover:border-border"
                          }`}
                        >
                          {m.name}
                        </button>
                        <span className="text-xs text-muted-foreground shrink-0">{m.size}</span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteLocal(m.name)}
                        className="text-muted-foreground hover:text-red-600 shrink-0 h-7 w-7 p-0"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
                {localModels.length > 0 && !model && (
                  <p className="text-xs text-muted-foreground mt-2">Click a model name above to set it as active.</p>
                )}
              </div>
            )}

            {/* Download catalogue */}
            <p className="text-xs text-muted-foreground mb-4">
              Download once — stays on the server permanently. No internet needed to chat.
            </p>

            {(["Small", "Medium", "Large"] as const).map((tier) => {
              const tierModels = LOCAL_MODELS.filter((m) => m.tier === tier);
              const tierColors = {
                Small:  { dot: "bg-green-500",  label: "text-green-600 dark:text-green-400",  sub: "< 2 GB · instant responses" },
                Medium: { dot: "bg-amber-500",  label: "text-amber-600 dark:text-amber-400",  sub: "4–6 GB · GPT-3.5 class quality" },
                Large:  { dot: "bg-red-500",    label: "text-red-600   dark:text-red-400",    sub: "9 GB+ · near GPT-4 quality" },
              }[tier];

              return (
                <div key={tier} className="mb-5">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${tierColors.dot}`} />
                    <span className={`text-xs font-bold uppercase tracking-wide ${tierColors.label}`}>{tier}</span>
                    <span className="text-[10px] text-muted-foreground">{tierColors.sub}</span>
                  </div>
                  <div className="grid gap-2">
                    {tierModels.map((m) => {
                      const isInstalled = localModels?.some((lm) => lm.name === m.fileName);
                      const dl = downloads[m.modelUrl];
                      const isDownloading = dl && !dl.done;

                      return (
                        <div key={m.modelUrl} className="px-4 py-3 rounded-xl border border-border bg-muted/20">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-medium">{m.label}</span>
                                {m.badge && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary shrink-0">{m.badge}</span>
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                                <span>{m.desc}</span>
                                <span className="opacity-40">·</span>
                                <span className="font-mono">{m.size}</span>
                                <span className="opacity-40">·</span>
                                <span>{m.ram}</span>
                              </div>
                            </div>

                            <div className="shrink-0">
                              {isInstalled ? (
                                <span className="text-xs text-green-600 flex items-center gap-1">
                                  <Check className="h-3 w-3" /> Installed
                                </span>
                              ) : isDownloading ? (
                                <span className="text-xs text-primary flex items-center gap-1 min-w-[52px]">
                                  <RefreshCw className="h-3 w-3 animate-spin" /> {dl.progress}%
                                </span>
                              ) : dl?.error ? (
                                <Button size="sm" variant="outline" onClick={() => handleDownloadLocal(m.modelUrl)} className="text-red-600">
                                  Retry
                                </Button>
                              ) : (
                                <Button size="sm" variant="outline" onClick={() => handleDownloadLocal(m.modelUrl)}>
                                  <Download className="h-3 w-3 mr-1" /> Download
                                </Button>
                              )}
                            </div>
                          </div>

                          {isDownloading && (
                            <div className="mt-2.5 space-y-1">
                              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full bg-primary rounded-full transition-all duration-500"
                                  style={{ width: `${dl.progress}%` }}
                                />
                              </div>
                              <p className="text-[10px] text-muted-foreground">Downloading… {dl.progress}% complete. Large models can take several minutes.</p>
                            </div>
                          )}
                          {dl?.error && (
                            <p className="text-xs text-red-500 mt-1 truncate">{dl.error}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Ollama Model Manager */}
        {provider === "ollama" && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Download className="h-4 w-4 text-primary" />
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Ollama Models</h2>
            </div>
            <div className="mb-5 p-4 rounded-xl border border-border bg-muted/30 space-y-3">
              <p className="text-xs font-semibold text-foreground">How to set up Ollama:</p>
              <ol className="text-xs text-muted-foreground space-y-2 list-none">
                {[
                  ["1", <>Install from <span className="font-mono text-foreground">ollama.com</span></>],
                  ["2", <><span className="font-mono bg-muted px-1 rounded text-foreground">ollama serve</span> in terminal</>],
                  ["3", <>Pull a model: <span className="font-mono bg-muted px-1 rounded text-foreground">ollama pull llama3.2</span></>],
                  ["4", <>Set the URL above to your machine's IP</>],
                ].map(([n, text]) => (
                  <li key={String(n)} className="flex gap-2">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px]">{String(n)}</span>
                    <span>{text as React.ReactNode}</span>
                  </li>
                ))}
              </ol>
            </div>
            {ollamaModels && ollamaModels.length > 0 && (
              <div className="mb-4 p-4 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-200 dark:border-green-800">
                <p className="text-xs font-medium text-green-700 dark:text-green-300 mb-2 flex items-center gap-1">
                  <Check className="h-3 w-3" /> Connected — installed models
                </p>
                {ollamaModels.map((m) => (
                  <div key={m.name} className="flex items-center justify-between text-xs mt-1">
                    <span className="font-mono">{m.name}</span>
                    <span className="text-muted-foreground">{m.size}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="grid gap-2">
              {POPULAR_OLLAMA_MODELS.map((m) => {
                const isInstalled = ollamaModels?.some((om) => om.name.startsWith(m.name.split(":")[0]));
                const isPulling = pullingModel === m.name;
                return (
                  <div key={m.name} className="flex items-center justify-between px-4 py-3 rounded-xl border border-border bg-muted/20">
                    <div>
                      <div className="font-mono text-sm font-medium">{m.name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{m.desc} · {m.size}</div>
                    </div>
                    {isInstalled ? (
                      <span className="text-xs text-green-600 flex items-center gap-1"><Check className="h-3 w-3" /> Installed</span>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => handlePull(m.name)} disabled={isPulling || pullModel.isPending}>
                        {isPulling ? <RefreshCw className="h-3 w-3 animate-spin mr-1" /> : <Download className="h-3 w-3 mr-1" />}
                        {isPulling ? "Pulling…" : "Pull"}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
