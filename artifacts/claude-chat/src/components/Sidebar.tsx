import { Link, useLocation } from "wouter";
import { formatDistanceToNow } from "date-fns";
import { Plus, MessageSquare, Trash2, X, BarChart2, Settings, LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useClerk, useUser } from "@clerk/react";
import {
  useListConversations,
  useDeleteConversation,
  useGetConversationStats,
  getListConversationsQueryKey,
  getGetConversationStatsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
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
import { useTheme, type Theme } from "@/components/ThemeProvider";
import { useAiName } from "@/hooks/use-ai-name";

const THEMES: { id: Theme; title: string; bg: string; ring: string }[] = [
  { id: "light",     title: "Light",       bg: "bg-amber-50 border border-amber-200",     ring: "ring-amber-400"   },
  { id: "dark-blue", title: "Dark Blue",   bg: "bg-[#111827] border border-[#1f2d45]",    ring: "ring-blue-500"    },
  { id: "amoled",    title: "AMOLED Black",bg: "bg-black border border-[#1a1a1a]",        ring: "ring-neutral-400" },
];

export function Sidebar({ currentId, onCloseMobile }: { currentId?: number; onCloseMobile: () => void }) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();
  const { name: aiName } = useAiName();
  const { signOut } = useClerk();
  const { user } = useUser();

  const { data: conversations, isLoading } = useListConversations();
  const { data: stats } = useGetConversationStats();

  const deleteMutation = useDeleteConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetConversationStatsQueryKey() });
        if (currentId) setLocation("/");
      },
    },
  });

  return (
    <>
      {/* Header */}
      <div className="p-4 shrink-0 flex items-center justify-between">
        <h1 className="font-serif text-xl font-bold tracking-tight text-sidebar-primary">{aiName}</h1>
        <Button variant="ghost" size="icon" className="md:hidden text-sidebar-foreground hover:bg-sidebar-accent" onClick={onCloseMobile}>
          <X className="h-5 w-5" />
        </Button>
      </div>

      {/* New Chat */}
      <div className="px-4 pb-4 shrink-0">
        <Button
          className="w-full bg-sidebar-primary hover:bg-sidebar-primary/90 text-sidebar-primary-foreground justify-start rounded-full shadow-sm font-medium"
          onClick={() => { setLocation("/"); onCloseMobile(); }}
        >
          <Plus className="mr-2 h-4 w-4" />
          New chat
        </Button>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto px-2 space-y-1">
        {isLoading ? (
          <div className="p-4 text-sm text-sidebar-foreground/50 animate-pulse">Loading…</div>
        ) : conversations?.length === 0 ? (
          <div className="p-4 text-sm text-sidebar-foreground/50 text-center">No conversations yet.</div>
        ) : (
          conversations?.map((conv) => (
            <Link key={conv.id} href={`/c/${conv.id}`}>
              <div className={`group flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition-colors text-sm ${
                currentId === conv.id
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "text-sidebar-foreground hover:bg-sidebar-accent/50"
              }`}>
                <div className="flex items-center gap-3 overflow-hidden">
                  <MessageSquare className={`h-4 w-4 shrink-0 ${currentId === conv.id ? "text-sidebar-primary" : "text-sidebar-foreground/60"}`} />
                  <div className="truncate">
                    <div className="truncate">{conv.title || "New Conversation"}</div>
                    <div className="text-[10px] text-sidebar-foreground/50 font-normal mt-0.5">
                      {formatDistanceToNow(new Date(conv.createdAt), { addSuffix: true })}
                    </div>
                  </div>
                </div>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button className="p-1.5 rounded-md hover:bg-sidebar-border text-sidebar-foreground/50 hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity focus:opacity-100 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="bg-popover border-border">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
                      <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={(e) => { e.preventDefault(); deleteMutation.mutate({ id: conv.id }); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </Link>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="p-4 shrink-0 border-t border-sidebar-border mt-auto space-y-3">
        {stats && (
          <>
            <div className="flex items-center gap-2 text-xs text-sidebar-foreground/60 mb-2">
              <BarChart2 className="h-3.5 w-3.5" />
              <span className="font-medium tracking-wide uppercase">Activity</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-sidebar-accent/50 p-2 rounded-md">
                <div className="text-sidebar-foreground/50 mb-0.5">Total Chats</div>
                <div className="font-mono text-sidebar-foreground">{stats.totalConversations}</div>
              </div>
              <div className="bg-sidebar-accent/50 p-2 rounded-md">
                <div className="text-sidebar-foreground/50 mb-0.5">Total Msgs</div>
                <div className="font-mono text-sidebar-foreground">{stats.totalMessages}</div>
              </div>
            </div>
          </>
        )}

        {/* Theme switcher */}
        <div className="flex items-center justify-between pt-1">
          <span className="text-[10px] uppercase tracking-widest text-sidebar-foreground/40 font-medium">Theme</span>
          <div className="flex items-center gap-1.5">
            {THEMES.map((t) => (
              <button key={t.id} title={t.title} onClick={() => setTheme(t.id)}
                className={`w-5 h-5 rounded-full transition-all ${t.bg} ${theme === t.id ? `ring-2 ring-offset-1 ring-offset-sidebar ${t.ring} scale-110` : "opacity-60 hover:opacity-100"}`}
              />
            ))}
          </div>
        </div>

        <Link href="/settings">
          <button className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition-colors" data-testid="link-settings" onClick={onCloseMobile}>
            <Settings className="h-3.5 w-3.5" />
            <span>AI Settings</span>
          </button>
        </Link>

        {/* User profile + sign out */}
        {user && (
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-sidebar-border/50">
            <div className="flex items-center gap-2 min-w-0">
              {user.imageUrl ? (
                <img src={user.imageUrl} alt="" className="w-6 h-6 rounded-full shrink-0 object-cover" />
              ) : (
                <div className="w-6 h-6 rounded-full shrink-0 bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary">
                  {(user.firstName?.[0] ?? user.emailAddresses?.[0]?.emailAddress?.[0] ?? "?").toUpperCase()}
                </div>
              )}
              <span className="text-xs text-sidebar-foreground/60 truncate">
                {user.firstName ?? user.emailAddresses?.[0]?.emailAddress ?? "Account"}
              </span>
            </div>
            <button
              onClick={() => signOut({ redirectUrl: "/" })}
              title="Sign out"
              className="p-1.5 rounded-md text-sidebar-foreground/40 hover:text-sidebar-foreground hover:bg-sidebar-accent/50 transition-colors shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
