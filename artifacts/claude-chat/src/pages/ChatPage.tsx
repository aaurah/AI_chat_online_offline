import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { Menu, Plus, PenSquare } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { ChatArea } from "@/components/ChatArea";
import { useIsMobile } from "@/hooks/use-mobile";
import { useGetConversation } from "@workspace/api-client-react";

export default function ChatPage() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const conversationId = params.id ? parseInt(params.id, 10) : undefined;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isMobile = useIsMobile();

  const { data: conversation } = useGetConversation(conversationId!, {
    query: {
      enabled: !!conversationId,
      queryKey: conversationId ? [`/api/conversations/${conversationId}`] : [],
    },
  });

  useEffect(() => {
    if (isMobile) setSidebarOpen(false);
  }, [conversationId, isMobile]);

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
        {isMobile && (
          <div className="shrink-0 h-14 border-b border-border flex items-center justify-between px-3 bg-background z-10">
            <button
              onClick={() => setSidebarOpen(true)}
              className="w-10 h-10 flex items-center justify-center rounded-xl text-foreground hover:bg-muted active:bg-muted/70 transition-colors"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="font-semibold text-sm truncate max-w-[55%] text-center">
              {conversation?.title ?? "Claude"}
            </span>

            <button
              onClick={() => setLocation("/")}
              className="w-10 h-10 flex items-center justify-center rounded-xl text-foreground hover:bg-muted active:bg-muted/70 transition-colors"
              aria-label="New chat"
            >
              <PenSquare className="h-5 w-5" />
            </button>
          </div>
        )}

        <ChatArea conversationId={conversationId} />
      </div>
    </div>
  );
}
