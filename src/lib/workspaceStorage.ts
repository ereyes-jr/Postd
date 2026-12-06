import { useSyncExternalStore } from "react";
import { createBlankCardPayload, type CardPayload } from "@/lib/cardState";
import { getThemeById } from "@/lib/themes";

export const CONSENT_COOKIE_NAME = "snoops_save_consent";
export const ACTIVE_CARD_COOKIE_NAME = "snoops_active_card";
export const WORKSPACE_STORAGE_KEY = "postd-workspace-cards-v1";
export const LEGACY_DRAFT_STORAGE_KEY = "postd-active-draft-v1";
const WORKSPACE_CHANGE_EVENT = "postd-workspace-change";

export type SaveConsentState = "unset" | "accepted" | "declined";

export interface SavedCardRecord {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  payload: CardPayload;
}

export interface WorkspaceSnapshot {
  consent: SaveConsentState;
  cards: SavedCardRecord[];
  activeCardId: string | null;
}

export interface MasterBackupFile {
  app: "postd" | "postd-studio";
  version: 1;
  exportedAt: string;
  cards: SavedCardRecord[];
}

const SERVER_SNAPSHOT: WorkspaceSnapshot = {
  consent: "unset",
  cards: [],
  activeCardId: null,
};

let cachedSnapshot: WorkspaceSnapshot | null = null;

function notifyWorkspaceListeners(): void {
  cachedSnapshot = null;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(WORKSPACE_CHANGE_EVENT));
  }
}

export function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function writeCookie(
  name: string,
  value: string,
  maxAgeSec = 60 * 60 * 24 * 365,
): void {
  if (typeof document === "undefined") return;
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(
    value,
  )}; path=/; max-age=${maxAgeSec}; SameSite=Lax`;
}

export function getSaveConsent(): SaveConsentState {
  const raw = readCookie(CONSENT_COOKIE_NAME);
  if (raw === "accepted" || raw === "declined") return raw;
  return "unset";
}

export function getActiveCardCookie(): string | null {
  const raw = readCookie(ACTIVE_CARD_COOKIE_NAME);
  return raw && raw.trim() ? raw.trim() : null;
}

export function setActiveCardCookie(id: string | null): void {
  if (typeof document === "undefined") return;
  if (!id) {
    writeCookie(ACTIVE_CARD_COOKIE_NAME, "", 0);
  } else {
    writeCookie(ACTIVE_CARD_COOKIE_NAME, id, 60 * 60 * 24 * 365);
  }
  notifyWorkspaceListeners();
}

export function generateCardId(): string {
  return `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function deriveCardDisplayName(
  payload: CardPayload,
  fallbackThemeName?: string,
): string {
  const rec = payload.recipient?.trim();
  if (rec) {
    return `For ${rec.slice(0, 32)}`;
  }
  const headline = payload.greetingHeadline?.trim();
  if (headline) {
    return headline.length > 36 ? `${headline.slice(0, 35)}…` : headline;
  }
  return fallbackThemeName?.trim() || "Untitled Card";
}

function normalizeRecord(raw: unknown): SavedCardRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const payload = obj.payload as CardPayload | undefined;
  if (!payload || typeof payload !== "object" || payload.v !== 1) return null;
  const id =
    typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : generateCardId();
  const themeName = getThemeById(payload.themeId).name;
  const name =
    typeof obj.name === "string" && obj.name.trim()
      ? obj.name.trim()
      : deriveCardDisplayName(payload, themeName);
  const now = Date.now();
  const createdAt =
    typeof obj.createdAt === "number" && Number.isFinite(obj.createdAt)
      ? obj.createdAt
      : now;
  const updatedAt =
    typeof obj.updatedAt === "number" && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : createdAt;
  return { id, name, createdAt, updatedAt, payload };
}

export function readStoredCards(): SavedCardRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeRecord)
      .filter((r): r is SavedCardRecord => Boolean(r))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function writeStoredCards(cards: SavedCardRecord[]): void {
  if (typeof window === "undefined") return;
  const sorted = [...cards].sort((a, b) => b.updatedAt - a.updatedAt);
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Strip oversized custom cover images starting from oldest cards if quota is tight
    try {
      const trimmed = sorted.map((card, idx) => {
        if (idx === 0 || !card.payload.customCoverDataUrl) return card;
        const { customCoverDataUrl: _omit, ...slimPayload } = card.payload;
        void _omit;
        return { ...card, payload: slimPayload };
      });
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      try {
        const ultraSlim = sorted.map((card) => {
          if (!card.payload.customCoverDataUrl) return card;
          const { customCoverDataUrl: _omit, ...slimPayload } = card.payload;
          void _omit;
          return { ...card, payload: slimPayload };
        });
        window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(ultraSlim));
      } catch {
        // Ignore restricted storage contexts
      }
    }
  }
}

export function setSaveConsent(state: "accepted" | "declined"): void {
  writeCookie(CONSENT_COOKIE_NAME, state, 60 * 60 * 24 * 365);

  if (state === "accepted" && typeof window !== "undefined") {
    const existing = readStoredCards();
    if (existing.length === 0) {
      try {
        const legacyRaw = window.localStorage.getItem(LEGACY_DRAFT_STORAGE_KEY);
        if (legacyRaw) {
          const parsed = JSON.parse(legacyRaw) as CardPayload;
          if (parsed && parsed.v === 1) {
            const now = Date.now();
            const migratedId = generateCardId();
            const record: SavedCardRecord = {
              id: migratedId,
              name: deriveCardDisplayName(parsed, getThemeById(parsed.themeId).name),
              createdAt: now,
              updatedAt: now,
              payload: parsed,
            };
            writeStoredCards([record]);
            writeCookie(ACTIVE_CARD_COOKIE_NAME, migratedId, 60 * 60 * 24 * 365);
          }
        }
      } catch {
        // Ignore malformed legacy draft
      }
    }
  }

  notifyWorkspaceListeners();
}

export function getSavedCardById(id: string): SavedCardRecord | null {
  if (!id) return null;
  return readStoredCards().find((c) => c.id === id) ?? null;
}

export function upsertSavedCard(input: {
  id?: string;
  name?: string;
  payload: CardPayload;
  forceSave?: boolean;
}): SavedCardRecord {
  const id = input.id?.trim() || generateCardId();
  const now = Date.now();
  const themeName = getThemeById(input.payload.themeId).name;
  const fallbackName = deriveCardDisplayName(input.payload, themeName);
  const cards = readStoredCards();
  const existing = cards.find((c) => c.id === id);

  const record: SavedCardRecord = {
    id,
    name: input.name?.trim() || existing?.name || fallbackName,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    payload: input.payload,
  };

  if (getSaveConsent() === "accepted" || input.forceSave) {
    const next = existing
      ? cards.map((c) => (c.id === id ? record : c))
      : [record, ...cards];
    writeStoredCards(next);
    writeCookie(ACTIVE_CARD_COOKIE_NAME, id, 60 * 60 * 24 * 365);
    notifyWorkspaceListeners();
  }

  return record;
}

export function createNewSavedCard(
  themeId: string,
  name?: string,
): SavedCardRecord {
  const theme = getThemeById(themeId);
  const payload: CardPayload = {
    ...createBlankCardPayload(theme.id),
    greetingHeadline: theme.defaultGreeting.headline,
    greetingBody: theme.defaultGreeting.body,
    signature: theme.defaultGreeting.signature,
  };
  return upsertSavedCard({
    id: generateCardId(),
    name: name?.trim() || theme.name,
    payload,
  });
}

export function renameSavedCard(id: string, name: string): SavedCardRecord | null {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const cards = readStoredCards();
  const existing = cards.find((c) => c.id === id);
  if (!existing) return null;
  const updated: SavedCardRecord = {
    ...existing,
    name: trimmed,
    updatedAt: Date.now(),
  };
  writeStoredCards(cards.map((c) => (c.id === id ? updated : c)));
  notifyWorkspaceListeners();
  return updated;
}

export function duplicateSavedCard(id: string): SavedCardRecord | null {
  const cards = readStoredCards();
  const existing = cards.find((c) => c.id === id);
  if (!existing) return null;
  const now = Date.now();
  const copy: SavedCardRecord = {
    id: generateCardId(),
    name: `${existing.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
    payload: JSON.parse(JSON.stringify(existing.payload)) as CardPayload,
  };
  writeStoredCards([copy, ...cards]);
  notifyWorkspaceListeners();
  return copy;
}

export function deleteSavedCard(id: string): void {
  const cards = readStoredCards();
  const next = cards.filter((c) => c.id !== id);
  writeStoredCards(next);
  if (getActiveCardCookie() === id) {
    if (next[0]) {
      writeCookie(ACTIVE_CARD_COOKIE_NAME, next[0].id, 60 * 60 * 24 * 365);
    } else {
      writeCookie(ACTIVE_CARD_COOKIE_NAME, "", 0);
    }
  }
  notifyWorkspaceListeners();
}

export function exportCardsBackup(
  cards: SavedCardRecord[],
  filename?: string,
): void {
  if (typeof window === "undefined" || cards.length === 0) return;
  const backup: MasterBackupFile = {
    app: "postd",
    version: 1,
    exportedAt: new Date().toISOString(),
    cards,
  };
  const dateStamp = new Date().toISOString().slice(0, 10);
  const resolvedFilename =
    filename?.trim() || `postd-cards-backup-${dateStamp}.json`;
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = resolvedFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importCardsBackupJson(rawText: string): {
  importedCount: number;
  cards: SavedCardRecord[];
} {
  const parsed = JSON.parse(rawText) as unknown;
  let candidateList: unknown[] = [];

  if (Array.isArray(parsed)) {
    candidateList = parsed;
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.cards)) {
      candidateList = obj.cards;
    } else if (obj.payload && typeof obj.payload === "object") {
      candidateList = [obj];
    } else if (obj.v === 1) {
      candidateList = [
        {
          id: generateCardId(),
          name: deriveCardDisplayName(obj as unknown as CardPayload),
          createdAt: Date.now(),
          updatedAt: Date.now(),
          payload: obj,
        },
      ];
    }
  }

  const normalized = candidateList
    .map(normalizeRecord)
    .filter((r): r is SavedCardRecord => Boolean(r));

  if (normalized.length === 0) {
    throw new Error("No valid card records found in that backup file.");
  }

  if (getSaveConsent() !== "accepted") {
    writeCookie(CONSENT_COOKIE_NAME, "accepted", 60 * 60 * 24 * 365);
  }

  const existing = readStoredCards();
  const map = new Map<string, SavedCardRecord>(existing.map((c) => [c.id, c]));
  for (const incoming of normalized) {
    const prev = map.get(incoming.id);
    if (!prev || incoming.updatedAt >= prev.updatedAt) {
      map.set(incoming.id, incoming);
    }
  }

  const merged = Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  writeStoredCards(merged);
  if (merged[0]) {
    writeCookie(ACTIVE_CARD_COOKIE_NAME, merged[0].id, 60 * 60 * 24 * 365);
  }
  notifyWorkspaceListeners();

  return {
    importedCount: normalized.length,
    cards: merged,
  };
}

function getWorkspaceSnapshot(): WorkspaceSnapshot {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  if (cachedSnapshot) return cachedSnapshot;
  cachedSnapshot = {
    consent: getSaveConsent(),
    cards: readStoredCards(),
    activeCardId: getActiveCardCookie(),
  };
  return cachedSnapshot;
}

function subscribeWorkspace(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => {
    cachedSnapshot = null;
    listener();
  };
  window.addEventListener(WORKSPACE_CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(WORKSPACE_CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function useWorkspaceState(): WorkspaceSnapshot {
  return useSyncExternalStore(
    subscribeWorkspace,
    getWorkspaceSnapshot,
    () => SERVER_SNAPSHOT,
  );
}
