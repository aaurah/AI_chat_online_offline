import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetConversation,
  getGetConversationQueryKey,
  useCreateConversation,
  getListConversationsQueryKey,
  getGetConversationStatsQueryKey,
} from "@workspace/api-client-react";
import { ChatInput, type PendingAttachment, type QueuedMessage } from "./ChatInput";
import { MessageBubble } from "./MessageBubble";
import { useAiName } from "@/hooks/use-ai-name";

type Attachment = { type: string; mediaType: string; data: string };

interface OptimisticMsg {
  content: string;
  attachments: Attachment[];
}

export function ChatArea({ conversationId }: { conversationId?: number }) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { name: aiName } = useAiName();

  const [streamingContent, setStreamingContent] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [optimisticMsg, setOptimisticMsg] = useState<OptimisticMsg | null>(null);
  const [queuedMsg, setQueuedMsg] = useState<QueuedMessage | null>(null);

  // Keep a ref so the streaming loop can read the latest queued message on completion
  const queuedMsgRef = useRef<QueuedMessage | null>(null);
  useEffect(() => { queuedMsgRef.current = queuedMsg; }, [queuedMsg]);

  const { data: conversation, isLoading } = useGetConversation(conversationId!, {
    query: {
      enabled: !!conversationId,
      queryKey: getGetConversationQueryKey(conversationId!),
    },
  });

  const createMutation = useCreateConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetConversationStatsQueryKey() });
      },
    },
  });

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  }, []);

  useEffect(() => { scrollToBottom("smooth"); }, [conversation?.messages?.length, isStreaming, scrollToBottom]);
  useEffect(() => { if (streamingContent) scrollToBottom("smooth"); }, [streamingContent, scrollToBottom]);

  const sendMessage = useCallback(async (
    content: string,
    pendingAttachments: PendingAttachment[],
    targetConvId?: number
  ): Promise<number | undefined> => {
    let convId = targetConvId ?? conversationId;

    if (!convId) {
      const title = content.length > 40 ? content.substring(0, 40) + "…" : content || "Image";
      const newConv = await createMutation.mutateAsync({ data: { title } });
      convId = newConv.id;
      setLocation(`/c/${convId}`);
    }

    const attachments: Attachment[] = pendingAttachments.map((a) => ({
      type: a.type,
      mediaType: a.mediaType,
      data: a.data,
    }));

    setOptimisticMsg({ content, attachments });
    setIsStreaming(true);
    setStreamingContent("");

    const res = await fetch(`/api/conversations/${convId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, attachments: attachments.length > 0 ? attachments : undefined }),
    });

    if (!res.ok) throw new Error("Failed to send message");

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const line of decoder.decode(value).split("\n")) {
        if (!line.startsWith("data: ")) continue;
        try {
          const json = JSON.parse(line.slice(6));
          if (json.done) {
            queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(convId!) });
            queryClient.invalidateQueries({ queryKey: getGetConversationStatsQueryKey() });
            setIsStreaming(false);
            setOptimisticMsg(null);
            setStreamingContent("");

            // Auto-fire queued message
            const queued = queuedMsgRef.current;
            if (queued) {
              setQueuedMsg(null);
              // Small delay so the final message renders first
              setTimeout(() => {
                sendMessage(queued.content, queued.attachments, convId).catch(() => {});
              }, 150);
            }
          } else if (json.content) {
            setStreamingContent((prev) => prev + json.content);
          }
        } catch { /* skip malformed */ }
      }
    }

    return convId;
  }, [conversationId, createMutation, queryClient, setLocation]);

  const handleSendMessage = useCallback(async (content: string, pendingAttachments: PendingAttachment[]) => {
    try {
      await sendMessage(content, pendingAttachments);
    } catch {
      setIsStreaming(false);
      setOptimisticMsg(null);
      if (conversationId) queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(conversationId) });
    }
  }, [sendMessage, conversationId, queryClient]);

  const handleQueue = useCallback((msg: QueuedMessage | null) => {
    setQueuedMsg(msg);
  }, []);

  /* ── Empty state ──────────────────────────────────────── */
  if (!conversationId && !optimisticMsg) {
    return (
      <div className="flex-1 flex flex-col min-h-0 h-full">
        <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center px-4 py-8">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-5 shadow-sm">
            <svg className="w-7 h-7 sm:w-8 sm:h-8" viewBox="0 0 24 24" fill="none">
              <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 13.5997 2.37562 15.1116 3.04346 16.4525C3.22094 16.8088 3.28001 17.2161 3.17712 17.6006L2.58151 19.8267C2.32295 20.793 3.20701 21.677 4.17335 21.4185L6.39939 20.8229C6.78393 20.72 7.19121 20.7791 7.54753 20.9565C8.88837 21.6244 10.4003 22 12 22Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h2 className="text-xl sm:text-2xl font-serif font-medium text-foreground mb-2 text-center">
            How can I help you today?
          </h2>
          <p className="text-muted-foreground text-center text-sm max-w-xs sm:max-w-md">
            {aiName} is ready — ask anything or attach an image.
          </p>
        </div>

        <div className="shrink-0 px-4 pb-4 pt-2 sm:px-6 sm:pb-6" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          <div className="max-w-3xl mx-auto w-full">
            <ChatInput
              onSend={handleSendMessage}
              onQueue={handleQueue}
              isStreaming={isStreaming}
              queuedMsg={queuedMsg}
              aiName={aiName}
            />
          </div>
        </div>
      </div>
    );
  }

  /* ── Active conversation ──────────────────────────────── */
  return (
    <div className="flex-1 flex flex-col min-h-0 h-full relative">
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="max-w-3xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-4 w-full flex flex-col gap-4 sm:gap-6">
          {isLoading && !optimisticMsg ? (
            <div className="flex justify-center p-8 text-muted-foreground text-sm">Loading…</div>
          ) : (
            <>
              {conversation?.messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} aiName={aiName} />
              ))}

              {optimisticMsg && (
                <MessageBubble
                  message={{
                    id: -1,
                    role: "user",
                    content: optimisticMsg.content,
                    attachments: optimisticMsg.attachments,
                    createdAt: new Date().toISOString(),
                    conversationId: conversationId || -1,
                  }}
                  aiName={aiName}
                />
              )}

              {isStreaming && (
                <MessageBubble
                  message={{ id: -2, role: "assistant", content: streamingContent, createdAt: new Date().toISOString(), conversationId: conversationId || -1 }}
                  isStreaming
                  aiName={aiName}
                />
              )}

              <div ref={messagesEndRef} className="h-1" />
            </>
          )}
        </div>
      </div>

      <div className="shrink-0 bg-gradient-to-t from-background via-background/95 to-transparent pt-8 px-3 sm:px-6" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
        <div className="max-w-3xl mx-auto w-full">
          <ChatInput
            onSend={handleSendMessage}
            onQueue={handleQueue}
            isStreaming={isStreaming}
            queuedMsg={queuedMsg}
            aiName={aiName}
          />
          {!isStreaming && (
            <p className="text-center text-[10px] text-muted-foreground mt-2">
              AI responses may not be accurate — always verify important information.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
