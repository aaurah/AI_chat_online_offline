import { formatDistanceToNow } from "date-fns";
import type { Message } from "@workspace/api-client-react";

export function MessageBubble({ message, isStreaming = false }: { message: Message, isStreaming?: boolean }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex w-full group ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[85%] gap-4 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
        {/* Avatar */}
        <div className="shrink-0 pt-1">
          {isUser ? (
            <div className="w-8 h-8 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center font-medium text-sm shadow-sm ring-1 ring-border/50">
              U
            </div>
          ) : (
            <div className="w-8 h-8 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 13.5997 2.37562 15.1116 3.04346 16.4525C3.22094 16.8088 3.28001 17.2161 3.17712 17.6006L2.58151 19.8267C2.32295 20.793 3.20701 21.677 4.17335 21.4185L6.39939 20.8229C6.78393 20.72 7.19121 20.7791 7.54753 20.9565C8.88837 21.6244 10.4003 22 12 22Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          )}
        </div>

        {/* Content */}
        <div className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
          <div className="flex items-center gap-2 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <span className="text-xs font-medium text-foreground/70">
              {isUser ? "You" : "Claude"}
            </span>
            {message.createdAt && (
              <span className="text-[10px] text-muted-foreground">
                {formatDistanceToNow(new Date(message.createdAt), { addSuffix: true })}
              </span>
            )}
          </div>
          
          <div 
            className={`
              prose prose-sm max-w-none break-words
              ${isUser 
                ? "bg-secondary text-secondary-foreground rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm ring-1 ring-border/30" 
                : "text-foreground leading-relaxed py-1"
              }
            `}
          >
            {message.content.split('\n').map((line, i) => (
              <span key={i}>
                {line}
                {i !== message.content.split('\n').length - 1 && <br />}
              </span>
            ))}
            {isStreaming && <span className="streaming-cursor" />}
          </div>
        </div>
      </div>
    </div>
  );
}
