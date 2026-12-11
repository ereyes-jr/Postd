import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { CardPayload } from "@/lib/cardState";
import { VALID_ENVELOPE_THEMES, type EnvelopeThemeId } from "@/lib/envelopes";

export interface StoredCardMeta {
  id: string;
  recipient: string;
  themeId: string;
  envelopeThemeId: EnvelopeThemeId;
  isLocked: boolean;
  clientAuthSalt: string | null;
  createdAt: number;
}

interface StoredCardRecord {
  id: string;
  recipient: string;
  theme_id: string;
  envelope_theme_id: string;
  payload_json: string;
  passcode_salt: string | null;
  passcode_hash: string | null;
  client_auth_salt?: string | null;
  failed_attempts?: number;
  locked_until?: number;
  created_at: number;
}

export type UnlockCardResult =
  | { status: "ok"; payload: CardPayload }
  | { status: "not_found" }
  | { status: "invalid"; attemptsRemaining: number }
  | { status: "locked"; retryAfterSec: number };

interface D1QueryResponse<T = Record<string, unknown>> {
  success?: boolean;
  result?: Array<{
    success?: boolean;
    results?: T[];
  }>;
  errors?: Array<{ message?: string }>;
}

const LOCAL_STORE_PATH = path.join(process.cwd(), ".data", "cards.json");
const LOCAL_DRAFTS_PATH = path.join(process.cwd(), ".data", "drafts.json");
const ID_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

interface StoredDraftRecord {
  id: string;
  payload_json: string;
  updated_at: number;
}

let d1Initialized = false;

export function isValidCardId(id: string): boolean {
  return /^[a-z0-9]{6,24}$/.test(id);
}

function generateCardId(length = 16): string {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return out;
}

function hashPasscode(passcode: string, salt?: string): { salt: string; hash: string } {
  const resolvedSalt = salt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(passcode.trim(), resolvedSalt, 32).toString("hex");
  return { salt: resolvedSalt, hash: derived };
}

function verifyPasscode(passcode: string, salt: string, expectedHash: string): boolean {
  const candidateHex = crypto.scryptSync(passcode.trim(), salt, 32).toString("hex");
  const a = Buffer.from(candidateHex, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getD1Config(): { accountId: string; databaseId: string; apiToken: string } | null {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || "";
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID?.trim() || "";
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim() || "";
  if (!accountId || !databaseId || !apiToken) return null;
  return { accountId, databaseId, apiToken };
}

async function d1Query<T = Record<string, unknown>>(
  sql: string,
  params: Array<string | number | null> = [],
): Promise<T[]> {
  const cfg = getD1Config();
  if (!cfg) {
    throw new Error("Cloudflare D1 is not configured");
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    cfg.accountId,
  )}/d1/database/${encodeURIComponent(cfg.databaseId)}/query`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.apiToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql, params }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`D1 HTTP ${res.status}`);
  }

  const data = (await res.json()) as D1QueryResponse<T>;
  if (!data.success) {
    const errMsg = data.errors?.[0]?.message || "D1 query failed";
    throw new Error(errMsg);
  }
  return data.result?.[0]?.results ?? [];
}

async function ensureD1Schema(): Promise<void> {
  if (d1Initialized) return;
  await d1Query(
    `CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY,
      recipient TEXT NOT NULL DEFAULT '',
      theme_id TEXT NOT NULL DEFAULT 'default',
      envelope_theme_id TEXT NOT NULL DEFAULT 'match',
      payload_json TEXT NOT NULL,
      passcode_salt TEXT,
      passcode_hash TEXT,
      client_auth_salt TEXT,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    )`,
  );

  // Idempotent migrations for existing D1 databases
  for (const alterSql of [
    "ALTER TABLE cards ADD COLUMN client_auth_salt TEXT",
    "ALTER TABLE cards ADD COLUMN failed_attempts INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE cards ADD COLUMN locked_until INTEGER NOT NULL DEFAULT 0",
  ]) {
    try {
      await d1Query(alterSql);
    } catch {
      // Column already exists
    }
  }

  await d1Query(
    `CREATE TABLE IF NOT EXISTS drafts (
      id TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )`,
  );
  await d1Query(
    `CREATE INDEX IF NOT EXISTS idx_drafts_updated_at ON drafts (updated_at)`,
  );
  d1Initialized = true;
}

async function readLocalMap<T>(filePath: string): Promise<Record<string, T>> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Record<string, T>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function writeLocalMap<T>(filePath: string, data: Record<string, T>): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

function normalizeEnvelopeThemeId(raw?: string): EnvelopeThemeId {
  if (raw && VALID_ENVELOPE_THEMES.has(raw as EnvelopeThemeId)) {
    return raw as EnvelopeThemeId;
  }
  return "match";
}

function recordToMeta(row: Omit<StoredCardRecord, "payload_json">): StoredCardMeta {
  return {
    id: row.id,
    recipient: row.recipient ?? "",
    themeId: row.theme_id || "default",
    envelopeThemeId: normalizeEnvelopeThemeId(row.envelope_theme_id),
    isLocked: Boolean(row.passcode_hash && row.passcode_salt),
    clientAuthSalt: row.client_auth_salt ?? null,
    createdAt: Number(row.created_at) || Date.now(),
  };
}

function parsePayloadJson(raw: string): CardPayload | null {
  try {
    const parsed = JSON.parse(raw) as CardPayload;
    if (!parsed || typeof parsed !== "object" || parsed.v !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

function stripSensitiveDraftFields(payload: CardPayload): CardPayload {
  const safePayload: CardPayload = { ...payload };
  delete safePayload.giftCard;
  delete safePayload.encryptedGiftCard;
  return safePayload;
}

async function persistLockState(
  id: string,
  failedAttempts: number,
  lockedUntil: number,
): Promise<void> {
  if (getD1Config()) {
    await ensureD1Schema();
    await d1Query(
      `UPDATE cards SET failed_attempts = ?, locked_until = ? WHERE id = ?`,
      [failedAttempts, lockedUntil, id],
    );
    return;
  }

  const all = await readLocalMap<StoredCardRecord>(LOCAL_STORE_PATH);
  if (all[id]) {
    all[id] = {
      ...all[id],
      failed_attempts: failedAttempts,
      locked_until: lockedUntil,
    };
    await writeLocalMap(LOCAL_STORE_PATH, all);
  }
}

export interface CreateStoredCardOptions {
  passcode?: string;
  authProof?: string;
  clientAuthSalt?: string;
}

export async function createStoredCard(
  payload: CardPayload,
  options?: string | CreateStoredCardOptions,
): Promise<{ id: string; isLocked: boolean; storage: "d1" | "local" }> {
  const id = generateCardId(16);
  const resolved: CreateStoredCardOptions =
    typeof options === "string" ? { passcode: options } : (options ?? {});

  const trimmedProof = resolved.authProof?.trim() ?? "";
  const trimmedSalt = resolved.clientAuthSalt?.trim() ?? "";
  const trimmedPass = resolved.passcode?.trim() ?? "";

  const usesZeroKnowledgeProof = trimmedProof.length > 0 && trimmedSalt.length > 0;
  const authSecret = usesZeroKnowledgeProof ? trimmedProof : trimmedPass;
  const isLocked = authSecret.length > 0;
  const creds = isLocked ? hashPasscode(authSecret) : null;

  const record: StoredCardRecord = {
    id,
    recipient: payload.recipient?.trim() ?? "",
    theme_id: payload.themeId || "default",
    envelope_theme_id: payload.envelopeThemeId ?? "match",
    payload_json: JSON.stringify(payload),
    passcode_salt: creds?.salt ?? null,
    passcode_hash: creds?.hash ?? null,
    client_auth_salt: usesZeroKnowledgeProof ? trimmedSalt : null,
    failed_attempts: 0,
    locked_until: 0,
    created_at: Date.now(),
  };

  if (getD1Config()) {
    await ensureD1Schema();
    await d1Query(
      `INSERT INTO cards (
        id, recipient, theme_id, envelope_theme_id, payload_json, passcode_salt, passcode_hash, client_auth_salt, failed_attempts, locked_until, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        record.recipient,
        record.theme_id,
        record.envelope_theme_id,
        record.payload_json,
        record.passcode_salt,
        record.passcode_hash,
        record.client_auth_salt ?? null,
        0,
        0,
        record.created_at,
      ],
    );
    return { id, isLocked, storage: "d1" };
  }

  const all = await readLocalMap<StoredCardRecord>(LOCAL_STORE_PATH);
  all[id] = record;
  await writeLocalMap(LOCAL_STORE_PATH, all);
  return { id, isLocked, storage: "local" };
}

async function getRawRecord(id: string): Promise<StoredCardRecord | null> {
  if (!isValidCardId(id)) return null;

  if (getD1Config()) {
    await ensureD1Schema();
    const rows = await d1Query<StoredCardRecord>(
      `SELECT id, recipient, theme_id, envelope_theme_id, payload_json, passcode_salt, passcode_hash, client_auth_salt, failed_attempts, locked_until, created_at
       FROM cards WHERE id = ? LIMIT 1`,
      [id],
    );
    return rows[0] ?? null;
  }

  const all = await readLocalMap<StoredCardRecord>(LOCAL_STORE_PATH);
  return all[id] ?? null;
}

export async function getStoredCardMeta(id: string): Promise<StoredCardMeta | null> {
  if (!isValidCardId(id)) return null;

  if (getD1Config()) {
    await ensureD1Schema();
    const rows = await d1Query<Omit<StoredCardRecord, "payload_json">>(
      `SELECT id, recipient, theme_id, envelope_theme_id, passcode_salt, passcode_hash, client_auth_salt, created_at
       FROM cards WHERE id = ? LIMIT 1`,
      [id],
    );
    return rows[0] ? recordToMeta(rows[0]) : null;
  }

  const all = await readLocalMap<StoredCardRecord>(LOCAL_STORE_PATH);
  const row = all[id];
  return row ? recordToMeta(row) : null;
}

export async function getStoredCardForViewer(
  id: string,
): Promise<{ meta: StoredCardMeta; payload: CardPayload | null } | null> {
  const row = await getRawRecord(id);
  if (!row) return null;
  const meta = recordToMeta(row);
  if (meta.isLocked) {
    return { meta, payload: null };
  }
  const payload = parsePayloadJson(row.payload_json);
  if (!payload) return null;
  return { meta, payload };
}

export async function unlockStoredCard(
  id: string,
  credentials: string | { passcode?: string; authProof?: string },
): Promise<UnlockCardResult> {
  const row = await getRawRecord(id);
  if (!row) return { status: "not_found" };

  const now = Date.now();
  const lockedUntil = Number(row.locked_until) || 0;
  if (lockedUntil > now) {
    return {
      status: "locked",
      retryAfterSec: Math.max(1, Math.ceil((lockedUntil - now) / 1000)),
    };
  }

  const resolved =
    typeof credentials === "string" ? { passcode: credentials } : credentials;

  if (row.passcode_hash && row.passcode_salt) {
    const candidateSecret = row.client_auth_salt
      ? (resolved.authProof?.trim() ?? "")
      : (resolved.passcode?.trim() ?? "");

    const valid =
      candidateSecret.length > 0 &&
      verifyPasscode(candidateSecret, row.passcode_salt, row.passcode_hash);

    if (!valid) {
      const nextFailed = (Number(row.failed_attempts) || 0) + 1;
      let lockDurationMs = 0;
      if (nextFailed >= 10) {
        lockDurationMs = 2 * 60 * 60 * 1000;
      } else if (nextFailed >= 8) {
        lockDurationMs = 30 * 60 * 1000;
      } else if (nextFailed >= 5) {
        lockDurationMs = 5 * 60 * 1000;
      }
      const nextLockedUntil = lockDurationMs > 0 ? now + lockDurationMs : 0;
      await persistLockState(id, nextFailed, nextLockedUntil);

      if (nextLockedUntil > now) {
        return {
          status: "locked",
          retryAfterSec: Math.ceil(lockDurationMs / 1000),
        };
      }

      const nextThreshold = nextFailed < 5 ? 5 : nextFailed < 8 ? 8 : 10;
      return {
        status: "invalid",
        attemptsRemaining: Math.max(1, nextThreshold - nextFailed),
      };
    }

    if ((Number(row.failed_attempts) || 0) > 0 || lockedUntil > 0) {
      await persistLockState(id, 0, 0);
    }
  }

  const payload = parsePayloadJson(row.payload_json);
  if (!payload) return { status: "not_found" };
  return { status: "ok", payload };
}

export async function createOrRefreshTempDraft(
  payload: CardPayload,
  existingId?: string,
): Promise<{ id: string; updatedAt: number; storage: "d1" | "local" }> {
  const updatedAt = Date.now();
  const cutoff = updatedAt - DRAFT_TTL_MS;
  const safePayload = stripSensitiveDraftFields(payload);
  const payloadJson = JSON.stringify(safePayload);

  if (getD1Config()) {
    await ensureD1Schema();
    await d1Query(`DELETE FROM drafts WHERE updated_at < ?`, [cutoff]);

    if (existingId && isValidCardId(existingId)) {
      const updated = await d1Query<{ id: string }>(
        `UPDATE drafts SET payload_json = ?, updated_at = ? WHERE id = ? AND updated_at >= ? RETURNING id`,
        [payloadJson, updatedAt, existingId, cutoff],
      );
      if (updated[0]?.id) {
        return { id: updated[0].id, updatedAt, storage: "d1" };
      }
    }

    const id = generateCardId(16);
    await d1Query(
      `INSERT INTO drafts (id, payload_json, updated_at) VALUES (?, ?, ?)`,
      [id, payloadJson, updatedAt],
    );
    return { id, updatedAt, storage: "d1" };
  }

  const drafts = await readLocalMap<StoredDraftRecord>(LOCAL_DRAFTS_PATH);
  for (const [draftKey, rec] of Object.entries(drafts)) {
    if ((Number(rec.updated_at) || 0) < cutoff) {
      delete drafts[draftKey];
    }
  }

  const resolvedId =
    existingId && isValidCardId(existingId) && drafts[existingId]
      ? existingId
      : generateCardId(16);

  drafts[resolvedId] = {
    id: resolvedId,
    payload_json: payloadJson,
    updated_at: updatedAt,
  };
  await writeLocalMap(LOCAL_DRAFTS_PATH, drafts);
  return { id: resolvedId, updatedAt, storage: "local" };
}

export async function updateTempDraft(
  id: string,
  payload: CardPayload,
): Promise<{ id: string; updatedAt: number; storage: "d1" | "local" } | null> {
  if (!isValidCardId(id)) return null;

  const updatedAt = Date.now();
  const cutoff = updatedAt - DRAFT_TTL_MS;
  const payloadJson = JSON.stringify(stripSensitiveDraftFields(payload));

  if (getD1Config()) {
    await ensureD1Schema();
    const updated = await d1Query<{ id: string }>(
      `UPDATE drafts SET payload_json = ?, updated_at = ? WHERE id = ? AND updated_at >= ? RETURNING id`,
      [payloadJson, updatedAt, id, cutoff],
    );
    if (!updated[0]?.id) return null;
    return { id: updated[0].id, updatedAt, storage: "d1" };
  }

  const drafts = await readLocalMap<StoredDraftRecord>(LOCAL_DRAFTS_PATH);
  const existing = drafts[id];
  if (!existing || (Number(existing.updated_at) || 0) < cutoff) {
    return null;
  }

  drafts[id] = { id, payload_json: payloadJson, updated_at: updatedAt };
  await writeLocalMap(LOCAL_DRAFTS_PATH, drafts);
  return { id, updatedAt, storage: "local" };
}

export const saveTempDraft = createOrRefreshTempDraft;

export type TempDraftReadResult =
  | { status: "not_found" }
  | { status: "unchanged"; id: string; updatedAt: number }
  | { status: "ok"; id: string; payload: CardPayload; updatedAt: number };

export async function getTempDraftIfChanged(
  id: string,
  since?: number,
): Promise<TempDraftReadResult> {
  if (!isValidCardId(id)) return { status: "not_found" };

  const hasSince = typeof since === "number" && Number.isFinite(since) && since > 0;

  if (getD1Config()) {
    await ensureD1Schema();
    if (hasSince) {
      const metaRows = await d1Query<{ id: string; updated_at: number }>(
        `SELECT id, updated_at FROM drafts WHERE id = ? LIMIT 1`,
        [id],
      );
      const meta = metaRows[0];
      if (!meta) return { status: "not_found" };
      const updatedAt = Number(meta.updated_at) || 0;
      if (Date.now() - updatedAt > DRAFT_TTL_MS) {
        return { status: "not_found" };
      }
      if (updatedAt <= since) {
        return { status: "unchanged", id: meta.id, updatedAt };
      }
    }

    const rows = await d1Query<StoredDraftRecord>(
      `SELECT id, payload_json, updated_at FROM drafts WHERE id = ? LIMIT 1`,
      [id],
    );
    const row = rows[0] ?? null;
    if (!row) return { status: "not_found" };
    const updatedAt = Number(row.updated_at) || 0;
    if (Date.now() - updatedAt > DRAFT_TTL_MS) {
      return { status: "not_found" };
    }
    const payload = parsePayloadJson(row.payload_json);
    if (!payload) return { status: "not_found" };
    return {
      status: "ok",
      id: row.id,
      payload: stripSensitiveDraftFields(payload),
      updatedAt: updatedAt || Date.now(),
    };
  }

  const drafts = await readLocalMap<StoredDraftRecord>(LOCAL_DRAFTS_PATH);
  const row = drafts[id] ?? null;
  if (!row) return { status: "not_found" };
  const updatedAt = Number(row.updated_at) || 0;
  if (Date.now() - updatedAt > DRAFT_TTL_MS) {
    return { status: "not_found" };
  }
  if (hasSince && updatedAt <= since) {
    return { status: "unchanged", id: row.id, updatedAt };
  }

  const payload = parsePayloadJson(row.payload_json);
  if (!payload) return { status: "not_found" };
  return {
    status: "ok",
    id: row.id,
    payload: stripSensitiveDraftFields(payload),
    updatedAt: updatedAt || Date.now(),
  };
}

export async function getTempDraft(
  id: string,
): Promise<{ id: string; payload: CardPayload; updatedAt: number } | null> {
  const result = await getTempDraftIfChanged(id);
  if (result.status !== "ok") return null;
  return {
    id: result.id,
    payload: result.payload,
    updatedAt: result.updatedAt,
  };
}
