# Own Claude — Multi-Provider AI Chat

Your own Claude-style AI chat app. You configure an AI provider once on the server, and all users of your app can chat without needing API keys.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/claude-chat run dev` — run the frontend (port 20012)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (auto-provisioned)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, TailwindCSS, shadcn/ui, Wouter
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- AI: Anthropic SDK + OpenAI SDK (also used for Ollama's OpenAI-compatible API)
- Validation: Zod, drizzle-zod
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/db/src/schema/` — Drizzle table definitions (conversations, messages, settings)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/lib/ai-provider.ts` — Multi-provider AI abstraction
- `artifacts/claude-chat/src/pages/` — ChatPage, SettingsPage
- `artifacts/claude-chat/src/components/` — Sidebar, ChatArea, ChatInput, MessageBubble

## AI Providers

Configure in the app at `/settings` or via `PUT /api/settings/provider`:

| Provider | Requires | Mode |
|---|---|---|
| **Anthropic** | API key (console.anthropic.com) | Online |
| **OpenAI** | API key (platform.openai.com) | Online |
| **Ollama** | Ollama server URL | Offline/Local |

For Ollama: run `ollama serve` on any machine, point the Ollama URL to it. Pull models (llama3.2, mistral, etc.) from the Settings page.

## Architecture decisions

- Single API key stored server-side in `settings` table — users of the app never need their own key
- Streaming via SSE (`text/event-stream`) — Orval can't generate typed hooks for SSE, so the frontend uses raw `fetch` + `ReadableStream`
- Ollama uses OpenAI SDK with a custom `baseURL` since Ollama exposes an OpenAI-compatible `/v1` endpoint
- Body schemas use entity-shaped names (`MessageInput` not `SendMessageBody`) to avoid Orval TS2308 collisions

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After any OpenAPI spec change, always run `pnpm --filter @workspace/api-spec run codegen` before touching the frontend
- SSE endpoint (`POST /conversations/:id/messages`) returns `text/event-stream` — do NOT use the generated `useSendMessage` hook for this; use raw fetch
- Ollama's GitHub releases are blocked in this environment — run Ollama externally and point the URL to it
