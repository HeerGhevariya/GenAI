import { useCallback, useMemo, useState } from "react";
import { deleteSession as apiDeleteSession, getAllSessions, getSessionPreview } from "../utils/api";
import { generateSessionId, truncateText } from "../utils/helpers";
import type { DomainType, Message, SessionPreview } from "../types";

const SESSIONS_KEY = "gramin_sessions";
const CURRENT_SESSION_KEY = "gramin_current_session";
const LEGACY_SESSION_KEY = "rural_genai_session";
const MAX_SESSIONS = 50;
const DEFAULT_TITLE = "New Conversation / नई बातचीत";

function readCurrentSessionId(): string {
  const stored = localStorage.getItem(CURRENT_SESSION_KEY);
  if (stored) {
    return stored;
  }

  const legacy = localStorage.getItem(LEGACY_SESSION_KEY);
  if (legacy) {
    localStorage.setItem(CURRENT_SESSION_KEY, legacy);
    return legacy;
  }

  const created = generateSessionId();
  localStorage.setItem(CURRENT_SESSION_KEY, created);
  localStorage.setItem(LEGACY_SESSION_KEY, created);
  return created;
}

function normalizeSessions(next: SessionPreview[], currentSessionId: string): SessionPreview[] {
  const deduped = new Map<string, SessionPreview>();
  next.forEach((item) => {
    if (!item.sessionId) {
      return;
    }

    deduped.set(item.sessionId, {
      ...item,
      title: item.title || DEFAULT_TITLE,
      domain: item.domain || "general",
      timestamp: item.timestamp || new Date().toISOString(),
      messageCount: Number.isFinite(item.messageCount) ? item.messageCount : 0,
      isActive: item.sessionId === currentSessionId,
    });
  });

  return Array.from(deduped.values())
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, MAX_SESSIONS);
}

function persistSessions(sessions: SessionPreview[]): void {
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
}

function pickSessionTitle(messages: Message[]): string {
  const firstUser = messages.find((item) => item.role === "user" && item.content.trim());
  if (!firstUser) {
    return DEFAULT_TITLE;
  }
  return truncateText(firstUser.content.trim(), 40);
}

function pickSessionDomain(messages: Message[]): DomainType {
  const withDomain = messages.find((item) => item.domain && item.domain !== "general");
  return (withDomain?.domain as DomainType | null) ?? "general";
}

export interface UseConversationHistoryReturn {
  sessions: SessionPreview[];
  currentSessionId: string;
  setCurrentSessionId: (sessionId: string) => void;
  loadSession: (sessionId: string) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;
  createNewSession: () => string;
  upsertFromMessages: (sessionId: string, messages: Message[]) => Promise<void>;
}

export function useConversationHistory(): UseConversationHistoryReturn {
  const [currentSessionId, setCurrentSessionIdState] = useState<string>(() => readCurrentSessionId());
  const [sessions, setSessions] = useState<SessionPreview[]>(() =>
    normalizeSessions(getAllSessions(), readCurrentSessionId())
  );

  const setCurrentSessionId = useCallback((sessionId: string): void => {
    localStorage.setItem(CURRENT_SESSION_KEY, sessionId);
    localStorage.setItem(LEGACY_SESSION_KEY, sessionId);
    setCurrentSessionIdState(sessionId);
    setSessions((prev) => {
      const next = normalizeSessions(prev, sessionId);
      persistSessions(next);
      return next;
    });
  }, []);

  const loadSession = useCallback(
    async (sessionId: string): Promise<void> => {
      setCurrentSessionId(sessionId);
      const hasEntry = sessions.some((item) => item.sessionId === sessionId);
      if (hasEntry) {
        return;
      }

      const preview = await getSessionPreview(sessionId);
      if (!preview) {
        return;
      }

      setSessions((prev) => {
        const next = normalizeSessions(
          [
            {
              sessionId,
              title: truncateText(preview.content || DEFAULT_TITLE, 40),
              domain: preview.domain || "general",
              timestamp: preview.timestamp || new Date().toISOString(),
              messageCount: 1,
              isActive: true,
            },
            ...prev,
          ],
          sessionId
        );
        persistSessions(next);
        return next;
      });
    },
    [sessions, setCurrentSessionId]
  );

  const deleteSession = useCallback(
    async (sessionId: string): Promise<void> => {
      await apiDeleteSession(sessionId);

      setSessions((prev) => {
        const filtered = prev.filter((item) => item.sessionId !== sessionId);
        const nextCurrent = currentSessionId === sessionId ? filtered[0]?.sessionId ?? "" : currentSessionId;

        if (nextCurrent) {
          localStorage.setItem(CURRENT_SESSION_KEY, nextCurrent);
          localStorage.setItem(LEGACY_SESSION_KEY, nextCurrent);
        } else {
          localStorage.removeItem(CURRENT_SESSION_KEY);
        }

        setCurrentSessionIdState(nextCurrent);
        const next = normalizeSessions(filtered, nextCurrent);
        persistSessions(next);
        return next;
      });
    },
    [currentSessionId]
  );

  const createNewSession = useCallback((): string => {
    const nextSessionId = generateSessionId();
    setCurrentSessionId(nextSessionId);
    return nextSessionId;
  }, [setCurrentSessionId]);

  const upsertFromMessages = useCallback(
    async (sessionId: string, messages: Message[]): Promise<void> => {
      if (!sessionId || messages.length === 0) {
        return;
      }

      const latestTimestamp = messages[messages.length - 1]?.timestamp || new Date().toISOString();
      const nextEntry: SessionPreview = {
        sessionId,
        title: pickSessionTitle(messages),
        domain: pickSessionDomain(messages),
        timestamp: latestTimestamp,
        messageCount: messages.length,
        isActive: sessionId === currentSessionId,
      };

      setSessions((prev) => {
        const withoutCurrent = prev.filter((item) => item.sessionId !== sessionId);
        const next = normalizeSessions([nextEntry, ...withoutCurrent], currentSessionId);
        persistSessions(next);
        return next;
      });
    },
    [currentSessionId]
  );

  return useMemo(
    () => ({
      sessions,
      currentSessionId,
      setCurrentSessionId,
      loadSession,
      deleteSession,
      createNewSession,
      upsertFromMessages,
    }),
    [createNewSession, currentSessionId, deleteSession, loadSession, sessions, setCurrentSessionId, upsertFromMessages]
  );
}
