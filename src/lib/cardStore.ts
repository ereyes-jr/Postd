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
  created_at: number;
}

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

interface StoredDraftRecord {
  id: string;
  payload_json: string;
  updated_at: number;
}

let d1Initialized = false;

export function isValidCardId(id: string): boolean {
  return /^[a-z0-9]{6,20}$/.test(id);
}

function generateCardId(length = 10): string {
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
      created_at INTEGER NOT NULL
    )`,
  );
  await d1Query(
    `CREATE TABLE IF NOT EXISTS drafts (
      id TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )`,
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

export async function createStoredCard(
  payload: CardPayload,
  passcode?: string,
): Promise<{ id: string; isLocked: boolean; storage: "d1" | "local" }> {
  const id = generateCardId(10);
  const trimmedPass = passcode?.trim() ?? "";
  const isLocked = trimmedPass.length > 0;
  const creds = isLocked ? hashPasscode(trimmedPass) : null;

  const record: StoredCardRecord = {
    id,
    recipient: payload.recipient?.trim() ?? "",
    theme_id: payload.themeId || "default",
    envelope_theme_id: payload.envelopeThemeId ?? "match",
    payload_json: JSON.stringify(payload),
    passcode_salt: creds?.salt ?? null,
    passcode_hash: creds?.hash ?? null,
    created_at: Date.now(),
  };

  if (getD1Config()) {
    await ensureD1Schema();
    await d1Query(
      `INSERT INTO cards (
        id, recipient, theme_id, envelope_theme_id, payload_json, passcode_salt, passcode_hash, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        record.recipient,
        record.theme_id,
        record.envelope_theme_id,
        record.payload_json,
        record.passcode_salt,
        record.passcode_hash,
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
      `SELECT id, recipient, theme_id, envelope_theme_id, payload_json, passcode_salt, passcode_hash, created_at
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
      `SELECT id, recipient, theme_id, envelope_theme_id, passcode_salt, passcode_hash, created_at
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
  passcode: string,
): Promise<CardPayload | null> {
  const row = await getRawRecord(id);
  if (!row) return null;

  if (row.passcode_hash && row.passcode_salt) {
    if (!passcode.trim()) return null;
    const valid = verifyPasscode(passcode, row.passcode_salt, row.passcode_hash);
    if (!valid) return null;
  }

  return parsePayloadJson(row.payload_json);
}

export async function saveTempDraft(
  payload: CardPayload,
  existingId?: string,
): Promise<{ id: string; updatedAt: number; storage: "d1" | "local" }> {
  const id = existingId && isValidCardId(existingId) ? existingId : generateCardId(10);
  const updatedAt = Date.now();
  const payloadJson = JSON.stringify(payload);

  if (getD1Config()) {
    await ensureD1Schema();
    await d1Query(
      `INSERT INTO drafts (id, payload_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         payload_json = excluded.payload_json,
         updated_at = excluded.updated_at`,
      [id, payloadJson, updatedAt],
    );
    return { id, updatedAt, storage: "d1" };
  }

  const drafts = await readLocalMap<StoredDraftRecord>(LOCAL_DRAFTS_PATH);
  drafts[id] = { id, payload_json: payloadJson, updated_at: updatedAt };
  await writeLocalMap(LOCAL_DRAFTS_PATH, drafts);
  return { id, updatedAt, storage: "local" };
}

export async function getTempDraft(
  id: string,
): Promise<{ id: string; payload: CardPayload; updatedAt: number } | null> {
  if (!isValidCardId(id)) return null;

  let row: StoredDraftRecord | null = null;
  if (getD1Config()) {
    await ensureD1Schema();
    const rows = await d1Query<StoredDraftRecord>(
      `SELECT id, payload_json, updated_at FROM drafts WHERE id = ? LIMIT 1`,
      [id],
    );
    row = rows[0] ?? null;
  } else {
    const drafts = await readLocalMap<StoredDraftRecord>(LOCAL_DRAFTS_PATH);
    row = drafts[id] ?? null;
  }

  if (!row) return null;
  const payload = parsePayloadJson(row.payload_json);
  if (!payload) return null;
  return {
    id: row.id,
    payload,
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}
