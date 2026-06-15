import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Copy, Check } from "lucide-react";
import type { Message } from "@workspace/api-client-react";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button onClick={copy} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-1.5 py-0.5 rounded hover:bg-muted">
      {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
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

export function MessageBubble({
  message,
  isStreaming = false,
  aiName = "AI",
}: {
  message: Message;
  isStreaming?: boolean;
  aiName?: string;
}) {
  const isUser = message.role === "user";
  const [msgCopied, setMsgCopied] = useState(false);

  const copyMessage = () => {
    navigator.clipboard.writeText(message.content).then(() => {
      setMsgCopied(true);
      setTimeout(() => setMsgCopied(false), 2000);
    });
  };

  return (
    <div className={`flex w-full group ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[88%] gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
        {/* Avatar */}
        <div className="shrink-0 pt-1">
          {isUser ? (
            <div className="w-7 h-7 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center font-semibold text-xs shadow-sm ring-1 ring-border/40">
              U
            </div>
          ) : (
            <div className="w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shadow-sm text-[10px] font-bold tracking-tight" title={aiName}>
              {aiName.slice(0, 2).toUpperCase()}
            </div>
          )}
        </div>

        {/* Bubble */}
        <div className={`flex flex-col ${isUser ? "items-end" : "items-start"} min-w-0`}>
          {isUser ? (
            <div className="bg-secondary text-secondary-foreground rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm ring-1 ring-border/30 text-sm leading-relaxed whitespace-pre-wrap break-words">
              {message.content}
            </div>
          ) : (
            <div className="text-foreground w-full">
              <MarkdownContent content={message.content} isStreaming={isStreaming} />
            </div>
          )}

          {/* Copy — always visible on touch, hover only on desktop */}
          {!isStreaming && message.content && (
            <div className="flex items-center gap-1 mt-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
              <button
                onClick={copyMessage}
                className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors px-1.5 py-0.5 rounded hover:bg-muted"
              >
                {msgCopied ? <Check className="h-2.5 w-2.5 text-green-500" /> : <Copy className="h-2.5 w-2.5" />}
                {msgCopied ? "Copied" : "Copy"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
