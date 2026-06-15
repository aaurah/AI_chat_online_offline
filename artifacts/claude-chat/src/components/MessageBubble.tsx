import { useState, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Copy, Check, ThumbsUp, ThumbsDown, Volume2, VolumeX } from "lucide-react";
import type { Message } from "@workspace/api-client-react";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <ActionBtn
      onClick={() => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}
      title="Copy"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
    </ActionBtn>
  );
}

function ActionBtn({ onClick, title, active, activeClass, children }: {
  onClick: () => void;
  title: string;
  active?: boolean;
  activeClass?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`flex items-center justify-center w-7 h-7 rounded-lg transition-all
        ${active ? (activeClass ?? "bg-primary/15 text-primary") : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
    >
      {children}
    </button>
  );
}

function MarkdownContent({ content, isStreaming }: { content: string; isStreaming?: boolean }) {
  return (
    <div className="prose prose-sm max-w-none dark:prose-invert
      prose-p:my-2 prose-p:leading-relaxed
      prose-headings:font-semibold prose-headings:mt-4 prose-headings:mb-2
      prose-h1:text-lg prose-h2:text-base prose-h3:text-sm
      prose-ul:my-2 prose-ul:pl-4 prose-ol:my-2 prose-ol:pl-4
      prose-li:my-0.5 prose-li:leading-relaxed
      prose-blockquote:border-l-2 prose-blockquote:border-primary/40 prose-blockquote:pl-3 prose-blockquote:italic prose-blockquote:text-muted-foreground
      prose-table:text-sm prose-th:bg-muted/50 prose-th:px-3 prose-th:py-1.5 prose-td:px-3 prose-td:py-1.5
      prose-strong:font-semibold prose-em:italic
      prose-a:text-primary prose-a:underline
      [&>*:first-child]:mt-0 [&>*:last-child]:mb-0
    ">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className ?? "");
            const codeStr = String(children).replace(/\n$/, "");
            const isInline = !match && !codeStr.includes("\n");
            if (isInline) {
              return <code className="bg-muted text-foreground px-1.5 py-0.5 rounded text-[0.8em] font-mono" {...props}>{children}</code>;
            }
            return (
              <div className="not-prose my-3 rounded-xl overflow-hidden border border-border shadow-sm">
                <div className="flex items-center justify-between px-4 py-2 bg-muted/70 border-b border-border">
                  <span className="text-xs font-mono text-muted-foreground">{match?.[1] ?? "code"}</span>
                  <CopyButton text={codeStr} />
                </div>
                <SyntaxHighlighter
                  style={oneLight}
                  language={match?.[1] ?? "text"}
                  PreTag="div"
                  customStyle={{ margin: 0, borderRadius: 0, background: "hsl(var(--muted) / 0.3)", fontSize: "0.8rem", padding: "1rem" }}
                >
                  {codeStr}
                </SyntaxHighlighter>
              </div>
            );
          },
          pre({ children }) { return <>{children}</>; },
        }}
      >
        {content}
      </ReactMarkdown>
      {isStreaming && <span className="inline-block w-0.5 h-4 bg-primary ml-0.5 animate-pulse align-middle" />}
    </div>
  );
}

type Attachment = { type: string; mediaType: string; data: string };

function AttachmentRow({ attachments }: { attachments: Attachment[] }) {
  const [lightbox, setLightbox] = useState<string | null>(null);
  const images = attachments.filter((a) => a.type === "image");
  if (!images.length) return null;
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-2">
        {images.map((a, i) => (
          <button key={i} onClick={() => setLightbox(`data:${a.mediaType};base64,${a.data}`)} className="focus:outline-none group">
            <img
              src={`data:${a.mediaType};base64,${a.data}`}
              alt={`attachment ${i + 1}`}
              className="h-32 max-w-[200px] object-cover rounded-xl border border-border shadow-sm group-hover:opacity-90 transition-opacity cursor-zoom-in"
            />
          </button>
        ))}
      </div>
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setLightbox(null)}
        >
          <img src={lightbox} alt="Full size" className="max-h-[90vh] max-w-[90vw] rounded-xl shadow-2xl object-contain" />
        </div>
      )}
    </>
  );
}

export function MessageBubble({
  message,
  isStreaming = false,
  aiName = "AI",
}: {
  message: Message & { attachments?: Attachment[] | null };
  isStreaming?: boolean;
  aiName?: string;
}) {
  const isUser = message.role === "user";
  const [reaction, setReaction] = useState<"like" | "dislike" | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const attachments = (message.attachments as Attachment[] | null) ?? [];

  const toggleReaction = (val: "like" | "dislike") => setReaction((prev) => (prev === val ? null : val));

  const toggleSpeech = () => {
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    const utt = new SpeechSynthesisUtterance(message.content);
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    utteranceRef.current = utt;
    window.speechSynthesis.speak(utt);
    setSpeaking(true);
  };

  return (
    <div className={`flex w-full group ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[88%] gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
        {/* Avatar */}
        <div className="shrink-0 pt-1">
          {isUser ? (
            <div className="w-7 h-7 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center font-semibold text-xs shadow-sm ring-1 ring-border/40">U</div>
          ) : (
            <div className="w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shadow-sm text-[10px] font-bold tracking-tight" title={aiName}>
              {aiName.slice(0, 2).toUpperCase()}
            </div>
          )}
        </div>

        {/* Bubble + Actions */}
        <div className={`flex flex-col ${isUser ? "items-end" : "items-start"} min-w-0`}>
          {isUser ? (
            <div className="bg-secondary text-secondary-foreground rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm ring-1 ring-border/30 text-sm leading-relaxed">
              {attachments.length > 0 && <AttachmentRow attachments={attachments} />}
              {message.content && <p className="whitespace-pre-wrap break-words">{message.content}</p>}
            </div>
          ) : (
            <div className="text-foreground w-full">
              <MarkdownContent content={message.content} isStreaming={isStreaming} />
            </div>
          )}

          {/* Action bar */}
          {!isStreaming && (message.content || attachments.length > 0) && (
            <div className={`flex items-center gap-0.5 mt-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity ${isUser ? "flex-row-reverse" : "flex-row"}`}>
              {message.content && <CopyButton text={message.content} />}
              <ActionBtn onClick={toggleSpeech} title={speaking ? "Stop" : "Read aloud"} active={speaking} activeClass="bg-blue-500/15 text-blue-500">
                {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </ActionBtn>
              {!isUser && (
                <>
                  <ActionBtn onClick={() => toggleReaction("like")} title="Good response" active={reaction === "like"} activeClass="bg-green-500/15 text-green-500">
                    <ThumbsUp className="h-3.5 w-3.5" />
                  </ActionBtn>
                  <ActionBtn onClick={() => toggleReaction("dislike")} title="Bad response" active={reaction === "dislike"} activeClass="bg-red-500/15 text-red-500">
                    <ThumbsDown className="h-3.5 w-3.5" />
                  </ActionBtn>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
