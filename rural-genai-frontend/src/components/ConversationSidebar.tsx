import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FaHistory, FaSearch, FaTimes, FaTrash, FaPlus } from "react-icons/fa";
import { formatDistanceToNow, isAfter, isToday, isYesterday, subDays } from "date-fns";
import DomainBadge from "./DomainBadge";
import { cn } from "../utils/cn";
import type { ConversationSidebarProps, SessionPreview } from "../types";

interface ConversationSidebarInternalProps extends ConversationSidebarProps {
  sessions: SessionPreview[];
  onDeleteSession: (sessionId: string) => Promise<void>;
}

type SessionGroup = {
  label: string;
  key: "today" | "yesterday" | "week" | "earlier";
  sessions: SessionPreview[];
};

function groupSessionsByDate(items: SessionPreview[]): SessionGroup[] {
  const sevenDaysAgo = subDays(new Date(), 7);

  const grouped: SessionGroup[] = [
    { key: "today", label: "आज / Today", sessions: [] },
    { key: "yesterday", label: "कल / Yesterday", sessions: [] },
    { key: "week", label: "इस हफ्ते / This Week", sessions: [] },
    { key: "earlier", label: "पहले / Earlier", sessions: [] },
  ];

  items.forEach((session) => {
    const stamp = new Date(session.timestamp);
    if (isToday(stamp)) {
      grouped[0].sessions.push(session);
      return;
    }
    if (isYesterday(stamp)) {
      grouped[1].sessions.push(session);
      return;
    }
    if (isAfter(stamp, sevenDaysAgo)) {
      grouped[2].sessions.push(session);
      return;
    }
    grouped[3].sessions.push(session);
  });

  return grouped.filter((group) => group.sessions.length > 0);
}

function formatSessionTimestamp(timestamp: string): string {
  const stamp = new Date(timestamp);
  if (isToday(stamp)) {
    return "आज / Today";
  }
  if (isYesterday(stamp)) {
    return "कल / Yesterday";
  }
  return `${formatDistanceToNow(stamp, { addSuffix: true })}`;
}

const ConversationSidebar: React.FC<ConversationSidebarInternalProps> = ({
  isOpen,
  onClose,
  onSelectSession,
  currentSessionId,
  onNewConversation,
  sessions,
  onDeleteSession,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>("");
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const onDocumentClick = (event: MouseEvent): void => {
      if (!panelRef.current) {
        return;
      }
      if (!panelRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    document.addEventListener("mousedown", onDocumentClick);
    return () => document.removeEventListener("mousedown", onDocumentClick);
  }, [isOpen, onClose]);

  const filteredSessions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return sessions;
    }
    return sessions.filter((item) => item.title.toLowerCase().includes(query));
  }, [searchQuery, sessions]);

  const groupedSessions = useMemo(() => groupSessionsByDate(filteredSessions), [filteredSessions]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.button
            type="button"
            aria-label="Close history / इतिहास बंद करें"
            className={cn("fixed inset-0 z-[99] sm:hidden")}
            style={{ background: "rgba(0,0,0,0.5)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            onClick={onClose}
          />

          <motion.aside
            ref={panelRef}
            initial={{ x: -280 }}
            animate={{ x: 0, transition: { type: "spring", stiffness: 280, damping: 30, mass: 0.9 } }}
            exit={{ x: -280, transition: { duration: 0.25, ease: "easeIn" } }}
            className={cn(
              "fixed left-0 top-0 z-[100] h-screen",
              "w-screen sm:w-[280px]",
              "flex flex-col"
            )}
            style={{
              background: "#14381a",
              boxShadow: "4px 0 24px rgba(0,0,0,0.25)",
            }}
          >
            <div className={cn("flex items-center justify-between px-4 pt-5 pb-3 border-b border-white/10") }>
              <div className={cn("flex items-center gap-2") }>
                <FaHistory className={cn("text-gold-400 text-sm") } />
                <h2 className={cn("text-white font-semibold text-sm")}>📋 Conversations / बातचीत</h2>
              </div>
              <button
                onClick={onClose}
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center",
                  "text-white/75 hover:text-white hover:bg-white/10 transition-colors"
                )}
                aria-label="Close sidebar / साइडबार बंद करें"
              >
                <FaTimes className={cn("text-xs") } />
              </button>
            </div>

            <div className={cn("px-3 pt-3 pb-2") }>
              <div className={cn("relative") }>
                <FaSearch className={cn("absolute left-3 top-1/2 -translate-y-1/2 text-white/60 text-xs") } />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search conversations / बातचीत खोजें"
                  className={cn(
                    "w-full h-10 rounded-lg pl-9 pr-3 text-sm text-white",
                    "bg-white/10 border border-white/15 placeholder:text-white/65",
                    "focus:outline-none focus:ring-2 focus:ring-green-300"
                  )}
                />
              </div>
            </div>

            <div className={cn("flex-1 overflow-y-auto overflow-x-hidden", "scroll-smooth") }>
              <div className={cn("px-2 pb-4") }>
                {groupedSessions.length === 0 ? (
                  <p className={cn("px-2 py-6 text-center text-white/70 text-sm") }>
                    कोई पुरानी बातचीत नहीं / No previous conversations
                  </p>
                ) : (
                  groupedSessions.map((group) => (
                    <div key={group.key} className={cn("pt-3") }>
                      <p className={cn("px-2 pb-2 text-[11px] uppercase tracking-wide text-gold-400 font-semibold") }>
                        {group.label}
                      </p>

                      <motion.div
                        initial="hidden"
                        animate="visible"
                        variants={{
                          hidden: {},
                          visible: { transition: { staggerChildren: 0.03 } },
                        }}
                        className={cn("space-y-1")}
                      >
                        {group.sessions.map((session) => {
                          const isActive = session.sessionId === currentSessionId;
                          return (
                            <motion.div
                              key={session.sessionId}
                              variants={{
                                hidden: { opacity: 0, y: 8 },
                                visible: { opacity: 1, y: 0 },
                              }}
                              transition={{ duration: 0.2, ease: "easeOut" }}
                              className={cn("group relative")}
                            >
                              <button
                                onClick={() => {
                                  void onSelectSession(session.sessionId);
                                }}
                                className={cn(
                                  "w-full rounded-lg px-3 py-2.5 text-left transition-colors",
                                  isActive
                                    ? "bg-white/15 border-l-[3px] border-gold-400"
                                    : "hover:bg-white/8"
                                )}
                              >
                                <p className={cn("text-sm truncate", isActive ? "text-white font-semibold" : "text-white") }>
                                  {session.title}
                                </p>
                                <div className={cn("mt-1.5 flex items-center gap-2") }>
                                  <span className={cn("text-xs text-white/55")}>{formatSessionTimestamp(session.timestamp)}</span>
                                  <DomainBadge domain={session.domain} />
                                </div>
                              </button>

                              <button
                                onClick={() => {
                                  const shouldDelete = window.confirm(
                                    "Delete this conversation? / क्या यह बातचीत हटानी है?"
                                  );
                                  if (shouldDelete) {
                                    void onDeleteSession(session.sessionId);
                                  }
                                }}
                                className={cn(
                                  "absolute right-2 top-2 w-7 h-7 rounded-md",
                                  "flex items-center justify-center text-red-300",
                                  "opacity-0 group-hover:opacity-100 transition-opacity",
                                  "hover:bg-red-500/20 hover:text-red-200"
                                )}
                                aria-label="Delete conversation / बातचीत हटाएं"
                              >
                                <FaTrash className={cn("text-xs") } />
                              </button>
                            </motion.div>
                          );
                        })}
                      </motion.div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className={cn("p-3 border-t border-white/10 sticky bottom-0") }>
              <button
                onClick={onNewConversation}
                className={cn(
                  "w-full h-11 rounded-xl text-white text-sm font-semibold",
                  "flex items-center justify-center gap-2",
                  "bg-gradient-to-r from-[#e4b949] to-[#c78f16]",
                  "hover:brightness-105 transition-all"
                )}
              >
                <FaPlus className={cn("text-xs") } />
                <span>नई बातचीत / New Chat</span>
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};

export default ConversationSidebar;
