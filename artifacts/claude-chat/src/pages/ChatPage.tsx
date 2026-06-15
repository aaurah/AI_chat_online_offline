import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { Menu, PenSquare, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Sidebar } from "@/components/Sidebar";
import { ChatArea } from "@/components/ChatArea";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  useGetConversation,
  useDeleteConversation,
  getListConversationsQueryKey,
  getGetConversationStatsQueryKey,
} from "@workspace/api-client-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAiName } from "@/hooks/use-ai-name";

export default function ChatPage() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const conversationId = params.id ? parseInt(params.id, 10) : undefined;
  const queryClient = useQueryClient();
  const { name: aiName } = useAiName();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isMobile = useIsMobile();

  const { data: conversation } = useGetConversation(conversationId!, {
    query: {
      enabled: !!conversationId,
      queryKey: conversationId ? [`/api/conversations/${conversationId}`] : [],
    },
  });

  const deleteMutation = useDeleteConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetConversationStatsQueryKey() });
        setLocation("/");
      },
    },
  });

  useEffect(() => {
    if (isMobile) setSidebarOpen(false);
  }, [conversationId, isMobile]);

  const DeleteButton = conversationId ? (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button
          className="w-10 h-10 flex items-center justify-center rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 active:bg-destructive/20 transition-colors"
          aria-label="Delete conversation"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent className="bg-popover border-border">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
          <AlertDialogDescription>All messages will be permanently removed. This cannot be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => deleteMutation.mutate({ id: conversationId })}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ) : null;

  return (
    <div className="flex bg-background overflow-hidden" style={{ height: "100dvh" }}>
      {/* Mobile backdrop */}
      {isMobile && sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`
          fixed inset-y-0 left-0 z-50 w-72 flex flex-col
          bg-sidebar text-sidebar-foreground border-r border-sidebar-border
          transition-transform duration-300 ease-in-out
          ${isMobile ? (sidebarOpen ? "translate-x-0" : "-translate-x-full") : "translate-x-0 static shrink-0"}
        `}
      >
        <Sidebar currentId={conversationId} onCloseMobile={() => setSidebarOpen(false)} />
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Mobile top bar */}
        {isMobile ? (
          <div className="shrink-0 h-14 border-b border-border flex items-center justify-between px-3 bg-background z-10">
            <button
              onClick={() => setSidebarOpen(true)}
              className="w-10 h-10 flex items-center justify-center rounded-xl text-foreground hover:bg-muted active:bg-muted/70 transition-colors"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="font-semibold text-sm truncate max-w-[45%] text-center">
              {conversation?.title ?? aiName}
            </span>

            <div className="flex items-center gap-1">
              {DeleteButton}
              <button
                onClick={() => setLocation("/")}
                className="w-10 h-10 flex items-center justify-center rounded-xl text-foreground hover:bg-muted active:bg-muted/70 transition-colors"
                aria-label="New chat"
              >
                <PenSquare className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          /* Desktop header — only show when a conversation is open */
          conversationId && (
            <div className="shrink-0 h-12 border-b border-border flex items-center justify-between px-4 bg-background z-10">
              <span className="text-sm font-medium text-foreground truncate max-w-lg">
                {conversation?.title ?? "Conversation"}
              </span>
              <div className="flex items-center gap-1">
                {DeleteButton}
                <button
                  onClick={() => setLocation("/")}
                  title="New chat"
                  className="w-9 h-9 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <PenSquare className="h-4 w-4" />
                </button>
              </div>
            </div>
          )
        )}

        <ChatArea conversationId={conversationId} />
      </div>
    </div>
  );
}
