import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Check, X, RefreshCw, Download, Cpu, Key, Globe, Zap } from "lucide-react";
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
  getGetProviderSettingsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

type Provider = "anthropic" | "openai" | "ollama";

const PROVIDER_MODELS: Record<Provider, string[]> = {
  anthropic: ["claude-opus-4-8", "claude-sonnet-4-6", "claude-haiku-4-5"],
  openai: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"],
  ollama: ["llama3.2", "llama3.1", "mistral", "gemma2", "phi3", "codellama", "deepseek-r1"],
};

const PROVIDER_LABELS: Record<Provider, { name: string; desc: string; icon: string }> = {
  anthropic: { name: "Anthropic Claude", desc: "Claude Sonnet, Opus, Haiku — online", icon: "A" },
  openai: { name: "OpenAI", desc: "GPT-4o, GPT-4 Turbo — online", icon: "O" },
  ollama: { name: "Ollama (Local)", desc: "Llama, Mistral, Gemma — runs offline on your server", icon: "L" },
};

const POPULAR_OLLAMA_MODELS = [
  { name: "llama3.2", size: "2.0 GB", desc: "Meta Llama 3.2 — fast & capable" },
  { name: "mistral", size: "4.1 GB", desc: "Mistral 7B — great reasoning" },
  { name: "gemma2", size: "5.4 GB", desc: "Google Gemma 2 — balanced" },
  { name: "phi3", size: "2.3 GB", desc: "Microsoft Phi-3 — efficient" },
  { name: "deepseek-r1", size: "4.7 GB", desc: "DeepSeek R1 — strong coder" },
  { name: "codellama", size: "3.8 GB", desc: "Meta Code Llama — coding focus" },
];

export default function SettingsPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: settings, isLoading } = useGetProviderSettings();
  const updateSettings = useUpdateProviderSettings();
  const testConnection = useTestProviderConnection();
  const { data: ollamaModels } = useListOllamaModels();
  const pullModel = usePullOllamaModel();

  const [provider, setProvider] = useState<Provider>("ollama");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [ollamaUrl, setOllamaUrl] = useState("http://localhost:11434");
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [pullingModel, setPullingModel] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setProvider((settings.provider as Provider) ?? "ollama");
      setModel(settings.model ?? "");
      setOllamaUrl(settings.ollamaUrl ?? "http://localhost:11434");
    }
  }, [settings]);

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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="animate-pulse text-muted-foreground text-sm">Loading settings…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="border-b border-border sticky top-0 bg-background/95 backdrop-blur z-10">
        <div className="max-w-2xl mx-auto px-6 py-4 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation("/")}
            className="text-muted-foreground hover:text-foreground"
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="font-semibold text-base">AI Provider Settings</h1>
            <p className="text-xs text-muted-foreground">Configure which AI powers your app for all users</p>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-6 py-8 space-y-8">

        {/* Provider Selection */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Cpu className="h-4 w-4 text-primary" />
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Select Provider</h2>
          </div>
          <div className="grid gap-3" data-testid="provider-selector">
            {(Object.keys(PROVIDER_LABELS) as Provider[]).map((p) => (
              <button
                key={p}
                onClick={() => {
                  setProvider(p);
                  setModel(PROVIDER_MODELS[p][0]);
                  setTestResult(null);
                }}
                data-testid={`button-provider-${p}`}
                className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all ${
                  provider === p
                    ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                    : "border-border hover:border-primary/40 hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                    provider === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}>
                    {PROVIDER_LABELS[p].icon}
                  </div>
                  <div>
                    <div className="font-medium text-sm">{PROVIDER_LABELS[p].name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{PROVIDER_LABELS[p].desc}</div>
                  </div>
                  {provider === p && <Check className="h-4 w-4 text-primary ml-auto" />}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Model Selection */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Zap className="h-4 w-4 text-primary" />
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Model</h2>
          </div>
          <div className="grid grid-cols-2 gap-2" data-testid="model-selector">
            {PROVIDER_MODELS[provider].map((m) => (
              <button
                key={m}
                onClick={() => setModel(m)}
                data-testid={`button-model-${m}`}
                className={`px-3 py-2.5 rounded-lg border text-sm text-left transition-all ${
                  model === m
                    ? "border-primary bg-primary/5 text-foreground font-medium"
                    : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <Label className="text-xs text-muted-foreground mb-1 block">Or enter a custom model name</Label>
            <Input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="e.g. llama3.2:latest"
              className="h-9 text-sm"
              data-testid="input-model-custom"
            />
          </div>
        </section>

        {/* API Key (Anthropic / OpenAI) */}
        {(provider === "anthropic" || provider === "openai") && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Key className="h-4 w-4 text-primary" />
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">API Key</h2>
            </div>
            <div className="space-y-2">
              <Input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={settings?.hasApiKey ? "Key saved — enter new key to replace" : `Enter your ${provider === "anthropic" ? "Anthropic" : "OpenAI"} API key`}
                className="h-9 text-sm font-mono"
                data-testid="input-api-key"
              />
              {settings?.hasApiKey && (
                <p className="text-xs text-green-600 flex items-center gap-1">
                  <Check className="h-3 w-3" /> API key is saved. Leave blank to keep existing key.
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {provider === "anthropic"
                  ? "Get your key at console.anthropic.com → Settings → API Keys"
                  : "Get your key at platform.openai.com → API keys"}
              </p>
            </div>
          </section>
        )}

        {/* Ollama URL */}
        {provider === "ollama" && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Globe className="h-4 w-4 text-primary" />
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Ollama Server URL</h2>
            </div>
            <Input
              value={ollamaUrl}
              onChange={(e) => setOllamaUrl(e.target.value)}
              placeholder="http://localhost:11434"
              className="h-9 text-sm font-mono"
              data-testid="input-ollama-url"
            />
            <p className="text-xs text-muted-foreground mt-2">
              Default is localhost if Ollama runs on this server. Change this to point to a remote Ollama instance.
            </p>
          </section>
        )}

        {/* Test & Save */}
        <section className="flex items-center gap-3 pt-2">
          <Button
            onClick={handleSave}
            disabled={updateSettings.isPending}
            className="flex-1"
            data-testid="button-save-settings"
          >
            {updateSettings.isPending ? (
              <RefreshCw className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Check className="h-4 w-4 mr-2" />
            )}
            Save Settings
          </Button>
          <Button
            variant="outline"
            onClick={handleTest}
            disabled={testConnection.isPending}
            data-testid="button-test-connection"
          >
            {testConnection.isPending ? (
              <RefreshCw className="h-4 w-4 animate-spin mr-2" />
            ) : null}
            Test Connection
          </Button>
        </section>

        {testResult && (
          <div className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${
            testResult.success
              ? "bg-green-50 border-green-200 text-green-800 dark:bg-green-900/20 dark:border-green-800 dark:text-green-300"
              : "bg-red-50 border-red-200 text-red-800 dark:bg-red-900/20 dark:border-red-800 dark:text-red-300"
          }`} data-testid="text-test-result">
            {testResult.success
              ? <Check className="h-4 w-4 mt-0.5 shrink-0" />
              : <X className="h-4 w-4 mt-0.5 shrink-0" />}
            {testResult.message}
          </div>
        )}

        {/* Ollama Model Manager */}
        {provider === "ollama" && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Download className="h-4 w-4 text-primary" />
              <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Local Models</h2>
            </div>

            {/* Setup guide */}
            <div className="mb-5 p-4 rounded-xl border border-border bg-muted/30 space-y-3">
              <p className="text-xs font-semibold text-foreground">How to run Ollama on your machine:</p>
              <ol className="text-xs text-muted-foreground space-y-2 list-none">
                <li className="flex gap-2">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px]">1</span>
                  <span>Install Ollama from <span className="font-mono text-foreground">ollama.com</span> (Mac, Windows, Linux)</span>
                </li>
                <li className="flex gap-2">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px]">2</span>
                  <span>Run in your terminal: <span className="font-mono bg-muted px-1 py-0.5 rounded text-foreground">ollama serve</span></span>
                </li>
                <li className="flex gap-2">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px]">3</span>
                  <span>Pull a model: <span className="font-mono bg-muted px-1 py-0.5 rounded text-foreground">ollama pull llama3.2</span></span>
                </li>
                <li className="flex gap-2">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px]">4</span>
                  <span>Set the Ollama URL above to your machine's IP (e.g. <span className="font-mono bg-muted px-1 py-0.5 rounded text-foreground">http://192.168.1.x:11434</span>)</span>
                </li>
              </ol>
              <p className="text-xs text-muted-foreground pt-1 border-t border-border">
                Once connected, models you've pulled will appear below and become available to all users of your app — no API key needed, runs 100% on your own hardware.
              </p>
            </div>

            {/* Installed models */}
            {ollamaModels && ollamaModels.length > 0 && (
              <div className="mb-4 p-4 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-200 dark:border-green-800">
                <p className="text-xs font-medium text-green-700 dark:text-green-300 mb-2 flex items-center gap-1">
                  <Check className="h-3 w-3" /> Ollama connected — installed models
                </p>
                <div className="space-y-1.5">
                  {ollamaModels.map((m) => (
                    <div key={m.name} className="flex items-center justify-between text-sm" data-testid={`model-installed-${m.name}`}>
                      <span className="font-mono text-foreground text-xs">{m.name}</span>
                      <span className="text-muted-foreground text-xs">{m.size}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pull from UI (only works when Ollama is connected) */}
            <p className="text-xs text-muted-foreground mb-3">Or trigger a pull remotely once Ollama is connected:</p>
            <div className="grid gap-2">
              {POPULAR_OLLAMA_MODELS.map((m) => {
                const isInstalled = ollamaModels?.some((om) => om.name.startsWith(m.name.split(":")[0]));
                const isPulling = pullingModel === m.name;
                return (
                  <div
                    key={m.name}
                    className="flex items-center justify-between px-4 py-3 rounded-xl border border-border bg-muted/20 hover:bg-muted/40 transition-colors"
                    data-testid={`model-card-${m.name}`}
                  >
                    <div>
                      <div className="font-mono text-sm font-medium">{m.name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{m.desc} · {m.size}</div>
                    </div>
                    {isInstalled ? (
                      <span className="text-xs text-green-600 flex items-center gap-1">
                        <Check className="h-3 w-3" /> Installed
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handlePull(m.name)}
                        disabled={isPulling || pullModel.isPending}
                        data-testid={`button-pull-${m.name}`}
                      >
                        {isPulling ? (
                          <RefreshCw className="h-3 w-3 animate-spin mr-1" />
                        ) : (
                          <Download className="h-3 w-3 mr-1" />
                        )}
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
