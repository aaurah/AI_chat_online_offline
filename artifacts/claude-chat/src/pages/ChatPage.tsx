import { useState, useRef, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { Sidebar } from "@/components/Sidebar";
import { ChatArea } from "@/components/ChatArea";
import { useIsMobile } from "@/hooks/use-mobile";

export default function ChatPage() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const conversationId = params.id ? parseInt(params.id, 10) : undefined;
  
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isMobile = useIsMobile();

  // Close sidebar on mobile when navigating
  useEffect(() => {
    if (isMobile) {
      setSidebarOpen(false);
    }
  }, [conversationId, isMobile]);

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden relative">
      {/* Mobile Sidebar Overlay */}
      {isMobile && sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40" 
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`
          fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 ease-in-out
          bg-sidebar text-sidebar-foreground border-r border-sidebar-border
          flex flex-col
          ${isMobile ? (sidebarOpen ? "translate-x-0" : "-translate-x-full") : "translate-x-0 static"}
        `}
      >
        <Sidebar currentId={conversationId} onCloseMobile={() => setSidebarOpen(false)} />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-background relative h-full">
        {/* Mobile header for opening sidebar */}
        {isMobile && (
          <div className="h-12 border-b border-border flex items-center px-4 bg-background z-10 sticky top-0 shrink-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="text-foreground p-1 -ml-1 rounded-md hover:bg-muted"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
            </button>
            <span className="ml-3 font-medium truncate">
               Claude Chat
            </span>
          </div>
        )}
        
        <ChatArea conversationId={conversationId} />
      </div>
    </div>
  );
}
