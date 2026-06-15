import { useState, useRef, useEffect } from "react";
import { SendHorizontal, Paperclip, X, ImageIcon, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface PendingAttachment {
  type: "image";
  mediaType: string;
  data: string;
  preview: string;
  name: string;
}

export interface QueuedMessage {
  content: string;
  attachments: PendingAttachment[];
}

interface ChatInputProps {
  onSend: (msg: string, attachments: PendingAttachment[]) => void;
  /** Called instead of onSend when the AI is still streaming */
  onQueue: (msg: QueuedMessage | null) => void;
  isStreaming: boolean;
  /** Currently queued message so we can show/clear it */
  queuedMsg: QueuedMessage | null;
  aiName?: string;
}

export function ChatInput({ onSend, onQueue, isStreaming, queuedMsg, aiName = "AI" }: ChatInputProps) {
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pre-fill input if a queued message is cleared (e.g. user wants to edit before it fires)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  useEffect(() => {
    return () => { attachments.forEach((a) => URL.revokeObjectURL(a.preview)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        const base64 = dataUrl.split(",")[1];
        setAttachments((prev) => [
          ...prev,
          { type: "image", mediaType: file.type, data: base64, preview: URL.createObjectURL(file), name: file.name },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeAttachment = (idx: number) => {
    setAttachments((prev) => {
      URL.revokeObjectURL(prev[idx].preview);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const canSubmit = input.trim().length > 0 || attachments.length > 0;

  const handleSend = () => {
    if (!canSubmit) return;
    if (isStreaming) {
      // Queue the message instead of sending immediately
      onQueue({ content: input.trim(), attachments });
      setInput("");
      setAttachments([]);
    } else {
      onSend(input.trim(), attachments);
      setInput("");
      setAttachments([]);
      if (window.matchMedia("(pointer: fine)").matches) {
        setTimeout(() => textareaRef.current?.focus(), 0);
      } else {
        textareaRef.current?.blur();
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      handleSend();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => { handleFiles(e.clipboardData.files); };
  const handleDrop = (e: React.DragEvent) => { e.preventDefault(); handleFiles(e.dataTransfer.files); };

  return (
    <div className="space-y-2">
      {/* Queued message banner */}
      {queuedMsg && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-primary/10 border border-primary/20 text-sm">
          <Clock className="h-4 w-4 text-primary mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <span className="text-[10px] uppercase tracking-wide text-primary font-semibold block mb-0.5">Queued — sends when {aiName} finishes</span>
            <p className="text-foreground/80 truncate text-xs">
              {queuedMsg.attachments.length > 0 && `📎 ${queuedMsg.attachments.length} image${queuedMsg.attachments.length > 1 ? "s" : ""} · `}
              {queuedMsg.content || <em className="text-muted-foreground">image only</em>}
            </p>
          </div>
          <button
            onClick={() => onQueue(null)}
            className="shrink-0 w-5 h-5 rounded-full hover:bg-destructive/20 text-muted-foreground hover:text-destructive flex items-center justify-center transition-colors mt-0.5"
            title="Cancel queued message"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Input box */}
      <div
        className={`relative w-full rounded-2xl bg-card border shadow-sm transition-all overflow-hidden
          ${isStreaming && !queuedMsg
            ? "border-primary/40 focus-within:ring-1 focus-within:ring-primary/60"
            : "border-input focus-within:ring-1 focus-within:ring-ring focus-within:border-ring"
          }`}
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
      >
        {/* Image previews */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-3">
            {attachments.map((att, i) => (
              <div key={i} className="relative group shrink-0">
                <img src={att.preview} alt={att.name} className="h-16 w-16 object-cover rounded-xl border border-border shadow-sm" />
                <button
                  onClick={() => removeAttachment(i)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="h-16 w-16 rounded-xl border-2 border-dashed border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors shrink-0"
            >
              <ImageIcon className="h-5 w-5" />
            </button>
          </div>
        )}

        <div className="flex items-end p-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach image"
            className="shrink-0 w-10 h-10 flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors ml-1"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={
              queuedMsg
                ? "Type another message…"
                : isStreaming
                ? `Queue next message for ${aiName}…`
                : attachments.length > 0
                ? "Ask about the image…"
                : `Message ${aiName}…`
            }
            rows={1}
            enterKeyHint="send"
            inputMode="text"
            autoComplete="off"
            autoCorrect="on"
            spellCheck
            className="flex-1 max-h-[180px] min-h-[44px] w-full resize-none bg-transparent px-2 sm:px-3 py-3 text-sm sm:text-base leading-relaxed focus:outline-none"
          />

          <div className="shrink-0 p-1">
            <Button
              size="icon"
              title={isStreaming ? "Queue message" : "Send message"}
              className={`h-10 w-10 rounded-xl transition-colors shadow-sm disabled:opacity-40
                ${isStreaming && canSubmit
                  ? "bg-primary/80 hover:bg-primary text-primary-foreground"
                  : "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80"
                }`}
              disabled={!canSubmit}
              onClick={handleSend}
              aria-label={isStreaming ? "Queue message" : "Send message"}
            >
              {isStreaming && canSubmit
                ? <Clock className="h-4 w-4" />
                : <SendHorizontal className="h-4 w-4" />
              }
            </Button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
          onClick={(e) => { (e.target as HTMLInputElement).value = ""; }}
        />
      </div>

      {/* Streaming hint */}
      {isStreaming && !queuedMsg && (
        <p className="text-center text-[10px] text-primary/60 animate-pulse">
          {aiName} is thinking… type your next message to queue it
        </p>
      )}
    </div>
  );
}
