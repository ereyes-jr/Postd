"use client";

import type { EncryptedGiftCardBlob, GiftCardInsert } from "@/lib/cardState";

export const MIN_GIFT_CARD_PASSCODE_LENGTH = 6;
const E2EE_PBKDF2_ITERATIONS = 310_000;
const AUTH_PBKDF2_ITERATIONS = 150_000;

export function isWebCryptoAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.crypto !== "undefined" &&
    typeof window.crypto.subtle !== "undefined"
  );
}

function requireSubtle(): SubtleCrypto {
  if (!isWebCryptoAvailable()) {
    throw new Error(
      "End-to-end encryption requires HTTPS or localhost in a modern browser.",
    );
  }
  return window.crypto.subtle;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function generateClientAuthSalt(): string {
  if (typeof window === "undefined" || !window.crypto?.getRandomValues) {
    throw new Error("Secure random generator unavailable.");
  }
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Derives a server authentication proof from the passcode using a domain-separated
 * PBKDF2-SHA256 pass so the raw passcode never leaves the browser.
 */
export async function deriveUnlockAuthProof(
  passcode: string,
  clientAuthSaltHex: string,
): Promise<string> {
  const subtle = requireSubtle();
  const encoder = new TextEncoder();
  const material = await subtle.importKey(
    "raw",
    encoder.encode(`postd-unlock-auth-v2:${passcode.trim()}`),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(clientAuthSaltHex.trim()),
      iterations: AUTH_PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    material,
    256,
  );
  return bytesToBase64Url(new Uint8Array(bits));
}

async function deriveAesKeyForGiftCard(
  passcode: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: "encrypt" | "decrypt",
): Promise<CryptoKey> {
  const subtle = requireSubtle();
  const encoder = new TextEncoder();
  const material = await subtle.importKey(
    "raw",
    encoder.encode(`postd-giftcard-e2ee-v1:${passcode.trim()}`),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    [usage],
  );
}

/**
 * Encrypts a gift card insert locally with AES-256-GCM before upload so the
 * server never sees the gift card code, amount, brand, or redemption link.
 */
export async function encryptGiftCardWithPasscode(
  giftCard: GiftCardInsert,
  passcode: string,
): Promise<EncryptedGiftCardBlob> {
  const subtle = requireSubtle();
  const trimmed = passcode.trim();
  if (trimmed.length < MIN_GIFT_CARD_PASSCODE_LENGTH) {
    throw new Error(
      `Passcode must be at least ${MIN_GIFT_CARD_PASSCODE_LENGTH} characters.`,
    );
  }

  const salt = new Uint8Array(new ArrayBuffer(16));
  const iv = new Uint8Array(new ArrayBuffer(12));
  window.crypto.getRandomValues(salt);
  window.crypto.getRandomValues(iv);

  const aesKey = await deriveAesKeyForGiftCard(
    trimmed,
    salt,
    E2EE_PBKDF2_ITERATIONS,
    "encrypt",
  );
  const plaintext = new TextEncoder().encode(JSON.stringify(giftCard));
  const ciphertext = await subtle.encrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    aesKey,
    toArrayBuffer(plaintext),
  );

  return {
    v: 1,
    alg: "AES-GCM",
    kdf: "PBKDF2-SHA256",
    iter: E2EE_PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

/**
 * Decrypts a zero-knowledge AES-256-GCM gift card blob in the recipient's browser.
 */
export async function decryptGiftCardWithPasscode(
  blob: EncryptedGiftCardBlob,
  passcode: string,
): Promise<GiftCardInsert> {
  const subtle = requireSubtle();
  if (
    !blob ||
    blob.v !== 1 ||
    blob.alg !== "AES-GCM" ||
    blob.kdf !== "PBKDF2-SHA256" ||
    typeof blob.iter !== "number" ||
    blob.iter < 100_000 ||
    blob.iter > 2_000_000
  ) {
    throw new Error("Unsupported encrypted gift card format.");
  }

  const salt = base64ToBytes(blob.salt);
  const iv = base64ToBytes(blob.iv);
  const ciphertext = base64ToBytes(blob.ct);
  const aesKey = await deriveAesKeyForGiftCard(
    passcode.trim(),
    salt,
    blob.iter,
    "decrypt",
  );

  const plainBuffer = await subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    aesKey,
    toArrayBuffer(ciphertext),
  );
  const decoded = new TextDecoder().decode(plainBuffer);
  const parsed = JSON.parse(decoded) as Partial<GiftCardInsert>;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid decrypted gift card payload.");
  }

  return {
    brand: typeof parsed.brand === "string" ? parsed.brand : "Gift Card",
    amount: typeof parsed.amount === "string" ? parsed.amount : "",
    code: typeof parsed.code === "string" ? parsed.code : "",
    ...(typeof parsed.note === "string" && parsed.note.trim()
      ? { note: parsed.note }
      : {}),
    ...(typeof parsed.redeemUrl === "string" && parsed.redeemUrl.trim()
      ? { redeemUrl: parsed.redeemUrl }
      : {}),
    ...(typeof parsed.accentHex === "string" && parsed.accentHex.trim()
      ? { accentHex: parsed.accentHex }
      : {}),
  };
}
