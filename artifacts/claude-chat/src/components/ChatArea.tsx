import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetConversation, 
  getGetConversationQueryKey,
  useCreateConversation,
  getListConversationsQueryKey,
  getGetConversationStatsQueryKey
} from "@workspace/api-client-react";
import { ChatInput } from "./ChatInput";
import { MessageBubble } from "./MessageBubble";

export function ChatArea({ conversationId }: { conversationId?: number }) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const [streamingContent, setStreamingContent] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [optimisticMessage, setOptimisticMessage] = useState<string | null>(null);

  // Fetch conversation if ID is present
  const { data: conversation, isLoading } = useGetConversation(conversationId!, {
    query: {
      enabled: !!conversationId,
      queryKey: getGetConversationQueryKey(conversationId!)
    }
  });

  const createMutation = useCreateConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetConversationStatsQueryKey() });
      }
    }
  });

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversation?.messages, streamingContent, optimisticMessage]);

  const handleSendMessage = async (content: string) => {
    let targetConvId = conversationId;

    // 1. Create conversation if needed
    if (!targetConvId) {
      const title = content.length > 40 ? content.substring(0, 40) + "..." : content;
      const newConv = await createMutation.mutateAsync({ data: { title } });
      targetConvId = newConv.id;
      // Navigate to new conversation URL without full reload
      setLocation(`/c/${targetConvId}`);
    }

    // 2. Set optimistic user message
    setOptimisticMessage(content);
    setIsStreaming(true);
    setStreamingContent("");

    try {
      // 3. Send message and start SSE stream
      const res = await fetch(`/api/conversations/${targetConvId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content })
      });

      if (!res.ok) {
        throw new Error("Failed to send message");
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const text = decoder.decode(value);
        const lines = text.split('\n');
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const json = JSON.parse(line.slice(6));
              if (json.done) {
                // Stream complete, invalidate queries to get final messages
                queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(targetConvId!) });
                queryClient.invalidateQueries({ queryKey: getGetConversationStatsQueryKey() });
                setIsStreaming(false);
                setOptimisticMessage(null);
                setStreamingContent("");
              } else if (json.content) {
                setStreamingContent(prev => prev + json.content);
              }
            } catch (e) {
              console.error("Failed to parse SSE line:", line);
            }
          }
        }
      }
    } catch (error) {
      console.error("Streaming error:", error);
      setIsStreaming(false);
      setOptimisticMessage(null);
      // Fallback invalidation
      if (targetConvId) {
        queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(targetConvId) });
      }
    }
  };

  if (!conversationId && !optimisticMessage) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-6 shadow-sm">
          <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 13.5997 2.37562 15.1116 3.04346 16.4525C3.22094 16.8088 3.28001 17.2161 3.17712 17.6006L2.58151 19.8267C2.32295 20.793 3.20701 21.677 4.17335 21.4185L6.39939 20.8229C6.78393 20.72 7.19121 20.7791 7.54753 20.9565C8.88837 21.6244 10.4003 22 12 22Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <h2 className="text-2xl font-serif font-medium text-foreground mb-2">How can I help you today?</h2>
        <p className="text-muted-foreground text-center max-w-md mb-8">
          I can help you with writing, analysis, coding, math, and more.
        </p>
        
        <div className="w-full max-w-3xl px-4 mt-auto">
          <ChatInput onSend={handleSendMessage} disabled={isStreaming} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full relative">
      <div className="flex-1 overflow-y-auto pt-6 pb-32">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 w-full flex flex-col gap-6">
          {isLoading && !optimisticMessage ? (
            <div className="flex justify-center p-8 text-muted-foreground">Loading...</div>
          ) : (
            <>
              {conversation?.messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              
              {/* Optimistic User Message */}
              {optimisticMessage && (
                <MessageBubble 
                  message={{ 
                    id: -1, 
                    role: "user", 
                    content: optimisticMessage, 
                    createdAt: new Date().toISOString(),
                    conversationId: conversationId || -1
                  }} 
                />
              )}
              
              {/* Streaming Assistant Message */}
              {isStreaming && (
                <MessageBubble 
                  message={{ 
                    id: -2, 
                    role: "assistant", 
                    content: streamingContent, 
                    createdAt: new Date().toISOString(),
                    conversationId: conversationId || -1
                  }} 
                  isStreaming={true}
                />
              )}
              
              <div ref={messagesEndRef} />
            </>
          )}
        </div>
      </div>
      
      {/* Input Area Overlay */}
      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-background via-background to-transparent pb-6 pt-10 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto w-full">
          <ChatInput onSend={handleSendMessage} disabled={isStreaming} />
          <div className="text-center text-[10px] text-muted-foreground mt-3">
            Claude can make mistakes. Please verify information.
          </div>
        </div>
      </div>
    </div>
  );
}
