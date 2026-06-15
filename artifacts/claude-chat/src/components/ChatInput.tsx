import { useState, useRef, useEffect } from "react";
import { SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ChatInput({ onSend, disabled }: { onSend: (msg: string) => void; disabled: boolean }) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const handleSend = () => {
    if (!input.trim() || disabled) return;
    onSend(input.trim());
    setInput("");
    // Re-focus on desktop; blur on mobile to dismiss keyboard
    if (window.matchMedia("(pointer: fine)").matches) {
      setTimeout(() => textareaRef.current?.focus(), 0);
    } else {
      textareaRef.current?.blur();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Desktop: Enter sends, Shift+Enter newline
    // Mobile: never intercept Enter (let the OS handle it)
    if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = input.trim().length > 0 && !disabled;

  return (
    <div className="relative flex items-end w-full rounded-2xl bg-card border border-input shadow-sm focus-within:ring-1 focus-within:ring-ring focus-within:border-ring transition-all overflow-hidden p-1">
      <textarea
        ref={textareaRef}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Message Claude…"
        disabled={disabled}
        rows={1}
        enterKeyHint="send"
        inputMode="text"
        autoComplete="off"
        autoCorrect="on"
        spellCheck
        className="flex-1 max-h-[180px] min-h-[44px] w-full resize-none bg-transparent px-3 sm:px-4 py-3 text-sm sm:text-base leading-relaxed focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      />
      <div className="shrink-0 p-1">
        <Button
          size="icon"
          className="h-10 w-10 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80 transition-colors shadow-sm disabled:opacity-40"
          disabled={!canSend}
          onClick={handleSend}
          aria-label="Send message"
        >
          <SendHorizontal className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
