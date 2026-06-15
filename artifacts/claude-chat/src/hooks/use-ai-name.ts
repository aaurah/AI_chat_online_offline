import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "ai-name-cache";
const DEFAULT_NAME = "ARIA";

let globalName: string = localStorage.getItem(STORAGE_KEY) ?? DEFAULT_NAME;
const listeners = new Set<(name: string) => void>();

function broadcast(name: string) {
  globalName = name;
  localStorage.setItem(STORAGE_KEY, name);
  listeners.forEach((fn) => fn(name));
}

/** Fetch the AI name from the server and broadcast to all subscribers */
export async function fetchAiName(): Promise<string> {
  try {
    const res = await fetch("/api/settings/ai-name");
    const data = await res.json() as { name: string };
    if (data.name) broadcast(data.name);
    return data.name ?? globalName;
  } catch {
    return globalName;
  }
}

/** Update the AI name on the server and broadcast to all subscribers */
export async function updateAiName(name: string): Promise<void> {
  const trimmed = name.trim() || DEFAULT_NAME;
  broadcast(trimmed);
  await fetch("/api/settings/ai-name", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: trimmed }),
  });
}

/**
 * Hook that returns the current AI name and keeps it synced.
 * Uses localStorage for instant display on first render, then
 * fetches the latest value from the server.
 */
export function useAiName() {
  const [name, setName] = useState<string>(globalName);

  useEffect(() => {
    listeners.add(setName);
    fetchAiName(); // refresh from server
    return () => { listeners.delete(setName); };
  }, []);

  const set = useCallback((n: string) => updateAiName(n), []);
  return { name, setName: set };
}
