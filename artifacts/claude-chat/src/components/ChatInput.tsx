import { useState, useRef, useEffect } from "react";
import { SendHorizontal, Paperclip, X, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface PendingAttachment {
  type: "image";
  mediaType: string;
  data: string; // base64
  preview: string; // object URL for display
  name: string;
}

export function ChatInput({
  onSend,
  disabled,
  aiName = "AI",
}: {
  onSend: (msg: string, attachments: PendingAttachment[]) => void;
  disabled: boolean;
  aiName?: string;
}) {
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  // Revoke object URLs on unmount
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

  const handleSend = () => {
    if ((!input.trim() && attachments.length === 0) || disabled) return;
    onSend(input.trim(), attachments);
    setInput("");
    setAttachments([]);
    if (window.matchMedia("(pointer: fine)").matches) {
      setTimeout(() => textareaRef.current?.focus(), 0);
    } else {
      textareaRef.current?.blur();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      handleSend();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    handleFiles(e.clipboardData.files);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  };

  const canSend = (input.trim().length > 0 || attachments.length > 0) && !disabled;

  return (
    <div
      className="relative w-full rounded-2xl bg-card border border-input shadow-sm focus-within:ring-1 focus-within:ring-ring focus-within:border-ring transition-all overflow-hidden"
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
    >
      {/* Image previews */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 px-3 pt-3">
          {attachments.map((att, i) => (
            <div key={i} className="relative group shrink-0">
              <img
                src={att.preview}
                alt={att.name}
                className="h-16 w-16 object-cover rounded-xl border border-border shadow-sm"
              />
              <button
                onClick={() => removeAttachment(i)}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-3 w-3" />
              </button>
              <div className="absolute inset-0 rounded-xl bg-black/0 group-hover:bg-black/10 transition-colors pointer-events-none" />
            </div>
          ))}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="h-16 w-16 rounded-xl border-2 border-dashed border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors shrink-0"
            title="Add more images"
          >
            <ImageIcon className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Input row */}
      <div className="flex items-end p-1">
        {/* Attach button */}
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
          placeholder={attachments.length > 0 ? `Ask about the image…` : `Message ${aiName}…`}
          disabled={disabled}
          rows={1}
          enterKeyHint="send"
          inputMode="text"
          autoComplete="off"
          autoCorrect="on"
          spellCheck
          className="flex-1 max-h-[180px] min-h-[44px] w-full resize-none bg-transparent px-2 sm:px-3 py-3 text-sm sm:text-base leading-relaxed focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />

        {/* Send button */}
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

      {/* Hidden file input */}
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
  );
}
