import { Link } from "wouter";
import { useAiName } from "@/hooks/use-ai-name";

export default function LandingPage() {
  const { name: aiName } = useAiName();

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col items-center justify-center px-4 text-center">
      <div className="max-w-md w-full space-y-8">
        <div className="space-y-3">
          <div className="flex items-center justify-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <svg viewBox="0 0 32 32" className="w-9 h-9 text-primary" fill="currentColor">
                <path d="M16 2C8.268 2 2 8.268 2 16s6.268 14 14 14 14-6.268 14-14S23.732 2 16 2zm0 4a10 10 0 0 1 7.07 17.07A10 10 0 1 1 16 6zm0 3a2 2 0 0 0-2 2v5a2 2 0 0 0 1 1.732V20a1 1 0 0 0 2 0v-2.268A2 2 0 0 0 18 16v-5a2 2 0 0 0-2-2zm0 10a1 1 0 1 0 0 2 1 1 0 0 0 0-2z" />
              </svg>
            </div>
          </div>
          <h1 className="text-4xl font-bold text-foreground">{aiName}</h1>
          <p className="text-muted-foreground text-lg">
            Your private AI assistant. Sign in to start chatting.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <Link href="/sign-up">
            <button className="w-full py-3 px-6 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors">
              Create account
            </button>
          </Link>
          <Link href="/sign-in">
            <button className="w-full py-3 px-6 rounded-xl border border-border text-foreground font-semibold text-sm hover:bg-muted/30 transition-colors">
              Sign in
            </button>
          </Link>
        </div>

        <p className="text-xs text-muted-foreground/60">
          Passkeys, email, Google and GitHub sign-in supported
        </p>
      </div>
    </div>
  );
}
