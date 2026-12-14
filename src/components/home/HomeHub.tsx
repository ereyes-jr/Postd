"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Cookie,
  Copy,
  Download,
  Eye,
  FileUp,
  Gift,
  Lightbulb,
  Music,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Sticker,
  Trash2,
  X,
} from "lucide-react";
import { decodeCardFromHash, encodeCardToHash } from "@/lib/compression";
import { getThemeById } from "@/lib/themes";
import { useEscapeKey } from "@/lib/useEscapeKey";
import {
  deleteSavedCard,
  duplicateSavedCard,
  exportCardsBackup,
  importCardsBackupJson,
  renameSavedCard,
  setSaveConsent,
  useWorkspaceState,
  type SavedCardRecord,
} from "@/lib/workspaceStorage";
import type { CardTheme } from "@/themes/types";
import { CardViewer } from "@/components/card/CardViewer";
import { QuickStartTips } from "@/components/home/QuickStartTips";
import { NewCardWizardModal } from "@/components/home/NewCardWizardModal";

function subscribeHash(cb: () => void): () => void {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

function getHashSnapshot(): string {
  return window.location.hash;
}

function formatSavedTimestamp(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function MiniCardThumbnail({
  theme,
  customCoverDataUrl,
}: {
  theme: CardTheme;
  customCoverDataUrl?: string;
}) {
  const coverSvg = useMemo(() => theme.renderCoverBaseSvg(), [theme]);

  if (customCoverDataUrl && customCoverDataUrl.startsWith("data:image/")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={customCoverDataUrl}
        alt={theme.name}
        className="h-full w-full object-cover"
      />
    );
  }

  if (theme.assets?.front) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={theme.assets.front}
        alt={theme.name}
        className="h-full w-full object-cover"
      />
    );
  }

  return (
    <div
      className="h-full w-full [&_svg]:h-full [&_svg]:w-full [&_svg]:object-cover"
      dangerouslySetInnerHTML={{ __html: coverSvg }}
    />
  );
}

export function HomeHub() {
  const urlHash = useSyncExternalStore(subscribeHash, getHashSnapshot, () => "");
  const legacyHashCard = useMemo(() => decodeCardFromHash(urlHash), [urlHash]);

  const workspace = useWorkspaceState();
  const importInputRef = useRef<HTMLInputElement>(null);

  const [enteredWorkspace, setEnteredWorkspace] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const [cookieModalOpen, setCookieModalOpen] = useState(false);
  const [backupMenuOpen, setBackupMenuOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEscapeKey(tipsOpen, () => setTipsOpen(false));
  useEscapeKey(cookieModalOpen, () => setCookieModalOpen(false));
  useEscapeKey(backupMenuOpen, () => setBackupMenuOpen(false));

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  if (legacyHashCard) {
    return <CardViewer />;
  }

  const isFirstTimeSplash =
    workspace.consent === "unset" &&
    workspace.cards.length === 0 &&
    !enteredWorkspace;

  const handleExportMasterBackup = () => {
    setBackupMenuOpen(false);
    if (workspace.cards.length === 0) {
      flashToast("Create or save a card first before exporting a backup.");
      return;
    }
    exportCardsBackup(workspace.cards);
    flashToast(
      `Downloaded Master Backup (${workspace.cards.length} ${
        workspace.cards.length === 1 ? "card" : "cards"
      })`,
    );
  };

  const handleExportSingleCard = (card: SavedCardRecord) => {
    const slug = card.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    exportCardsBackup([card], `postd-card-${slug || "keepsake"}.json`);
    flashToast(`Exported "${card.name}" (.json)`);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === "string" ? reader.result : "";
        const { importedCount } = importCardsBackupJson(text);
        setEnteredWorkspace(true);
        flashToast(
          `Imported ${importedCount} ${importedCount === 1 ? "card" : "cards"}!`,
        );
      } catch (err) {
        flashToast(
          err instanceof Error
            ? err.message
            : "Could not read that backup file.",
        );
      }
    };
    reader.readAsText(file);
  };

  const commitRename = (id: string) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      renameSavedCard(id, trimmed);
      flashToast("Card renamed");
    }
    setEditingId(null);
  };

  return (
    <main
      id="main-content"
      className="min-h-dvh w-full px-4 py-6 sm:px-6 sm:py-8"
      style={{
        background:
          "radial-gradient(circle at 20% 10%, #1F2D4A 0%, #111827 52%, #090D16 100%)",
      }}
    >
      {toast && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="pointer-events-none fixed top-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/25 bg-neutral-900/90 px-4 py-2 text-xs font-medium text-white shadow-xl backdrop-blur-xl"
        >
          {toast}
        </div>
      )}

      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportFile}
        className="hidden"
      />

      {isFirstTimeSplash ? (
        /* First-Time Visitor: Single Calm Welcome Splash Info Box */
        <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-xl items-center justify-center">
          <section
            aria-label="Welcome"
            data-first-time-splash="true"
            className="w-full rounded-[30px] border border-white/20 bg-white/92 p-7 shadow-[0_30px_90px_rgba(0,0,0,0.4)] backdrop-blur-2xl sm:p-9 dark:border-white/15 dark:bg-neutral-900/85"
          >
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FA2D48] to-[#b91c1c] text-white shadow-md">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  Postd
                </p>
                <h1 className="text-xl font-semibold tracking-tight text-neutral-900 sm:text-2xl dark:text-white">
                  Thank you for using Postd!
                </h1>
              </div>
            </div>

            <div className="space-y-3 text-[13.5px] leading-relaxed text-neutral-600 dark:text-neutral-300">
              <p>
                Postd is your personal digital card maker! There are{" "}
                <strong className="font-semibold text-neutral-900 dark:text-white">
                  no logins and no ads
                </strong>{" "}
                just what you see :D This is meant to recreate the feeling of making a card for
                someone special, so a lot of love was put into this project.
              </p>

              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3.5 text-[12.5px] leading-relaxed text-neutral-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-neutral-200">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Browser save cookie (not a tracking cookie)</span>
                </div>
                <p>
                  To let you save multiple cards and come back to them later, I store a small cookie
                  in your browser. It is only used to keep your cards saved on this device—it does
                  not track you across websites or share any data. Because everything stays locally
                  in your browser, I recommend downloading a{" "}
                  <strong className="font-semibold text-neutral-900 dark:text-white">
                    Master Backup (.json)
                  </strong>{" "}
                  file occasionally to keep a copy of your work.
                </p>
              </div>

              {/* Quick 4-Step Workflow Preview */}
              <div
                data-splash-workflow="true"
                className="grid grid-cols-4 gap-1.5 pt-1 text-center text-[10.5px] font-medium text-neutral-600 dark:text-neutral-300"
              >
                {[
                  { n: 1, label: "Envelope" },
                  { n: 2, label: "Cover" },
                  { n: 3, label: "Inside" },
                  { n: 4, label: "Send" },
                ].map((s) => (
                  <div
                    key={s.n}
                    className="rounded-xl border border-black/8 bg-black/[0.03] px-1.5 py-1.5 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <span className="mx-auto mb-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-neutral-900 text-[9.5px] font-bold text-white dark:bg-white dark:text-neutral-900">
                      {s.n}
                    </span>
                    <span className="block truncate">{s.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                data-accept-cookie="true"
                onClick={() => {
                  setSaveConsent("accepted");
                  setEnteredWorkspace(true);
                  setWizardOpen(true);
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-neutral-900 px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
              >
                <Plus className="h-4 w-4" />
                <span>Start a New Card</span>
              </button>

              <button
                type="button"
                data-decline-cookie="true"
                onClick={() => {
                  setSaveConsent("declined");
                  setEnteredWorkspace(true);
                  setWizardOpen(true);
                }}
                className="inline-flex items-center justify-center rounded-2xl border border-black/12 bg-black/[0.04] px-4 py-3 text-xs font-semibold text-neutral-700 transition hover:bg-black/[0.08] dark:border-white/15 dark:bg-white/8 dark:text-neutral-200"
              >
                Session Only (Don&apos;t Save)
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/8 pt-4 text-xs dark:border-white/10">
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 font-semibold text-neutral-600 transition hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>Import a Backup (.json)</span>
              </button>

              <button
                type="button"
                data-open-tips="true"
                onClick={() => setTipsOpen(true)}
                className="inline-flex items-center gap-1.5 font-semibold text-amber-600 transition hover:text-amber-700 dark:text-amber-300"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>Quick Start Tips</span>
              </button>
            </div>
          </section>
        </div>
      ) : (
        /* Returning / Active Workspace: Clean Header + Saved Cards Grid */
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FA2D48] to-[#b91c1c] text-white shadow-md">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-[14px] font-semibold tracking-tight text-white">
                  Postd
                </p>
                <p className="text-[11px] text-slate-300/80">
                  Local greeting cards on this device
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/font-maker"
                data-open-font-maker-link="true"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-xl transition hover:bg-white/18"
              >
                <Pencil className="h-3.5 w-3.5 text-amber-300" />
                <span>My Font</span>
              </Link>

              <button
                type="button"
                data-open-tips="true"
                onClick={() => setTipsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-xl transition hover:bg-white/18"
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-300" />
                <span>Tips</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  data-backup-menu-btn="true"
                  onClick={() => setBackupMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-xl transition hover:bg-white/18"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Backup</span>
                  <ChevronDown className="h-3 w-3 opacity-75" />
                </button>

                {backupMenuOpen && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-56 rounded-2xl border border-black/10 bg-white/95 p-1.5 shadow-xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95">
                    <button
                      type="button"
                      data-export-master-backup="true"
                      onClick={handleExportMasterBackup}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-neutral-800 transition hover:bg-black/6 dark:text-neutral-100 dark:hover:bg-white/10"
                    >
                      <Download className="h-3.5 w-3.5 text-[#FA2D48]" />
                      <span>Export All Cards ({workspace.cards.length})</span>
                    </button>
                    <button
                      type="button"
                      data-import-backup="true"
                      onClick={() => {
                        setBackupMenuOpen(false);
                        importInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-neutral-800 transition hover:bg-black/6 dark:text-neutral-100 dark:hover:bg-white/10"
                    >
                      <FileUp className="h-3.5 w-3.5 text-neutral-500" />
                      <span>Import Backup (.json)</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                data-cookie-status-btn="true"
                onClick={() => setCookieModalOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-xl transition ${
                  workspace.consent === "accepted"
                    ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                    : "border-white/20 bg-white/10 text-slate-200 hover:bg-white/18"
                }`}
              >
                <Cookie className="h-3.5 w-3.5" />
                <span>
                  {workspace.consent === "accepted" ? "Saved Locally" : "Session Only"}
                </span>
              </button>

              <button
                type="button"
                data-new-card-cta="true"
                onClick={() => setWizardOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-neutral-900 shadow-md transition hover:bg-neutral-100"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Start a New Card</span>
              </button>
            </div>
          </header>

          {/* Saved Cards Selection Grid */}
          <section
            aria-label="Your Cards"
            data-saved-cards-section="true"
            className="rounded-[28px] border border-white/25 bg-white/88 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.28)] backdrop-blur-2xl sm:p-6 dark:border-white/15 dark:bg-neutral-900/80"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-[19px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                  Your Cards
                </h1>
                <p className="text-[12px] text-neutral-500 dark:text-neutral-400">
                  Saved locally on this device · Export a Master Backup anytime under Backup
                </p>
              </div>
              <span className="rounded-full bg-black/6 px-3 py-1 text-xs font-semibold tabular-nums text-neutral-700 dark:bg-white/10 dark:text-neutral-200">
                {workspace.cards.length}{" "}
                {workspace.cards.length === 1 ? "card" : "cards"}
              </span>
            </div>

            {workspace.cards.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/15 bg-black/[0.02] px-4 py-14 text-center dark:border-white/15 dark:bg-white/[0.03]">
                <p className="text-base font-semibold text-neutral-800 dark:text-neutral-100">
                  No cards yet
                </p>
                <p className="mt-1 max-w-sm text-xs text-neutral-500 dark:text-neutral-400">
                  Pick a theme or build one from scratch with your own envelope and front cover.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setWizardOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Start a New Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 dark:border-white/15 dark:bg-white/10 dark:text-white"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    <span>Import Backup</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {workspace.cards.map((card) => {
                  const theme = getThemeById(card.payload.themeId);
                  const viewHash = encodeCardToHash(card.payload);
                  const stickerCount = (card.payload.stickers ?? []).length;
                  const hasMusic =
                    Boolean(card.payload.musicTrackId) &&
                    card.payload.musicTrackId !== "none";
                  const hasGift = Boolean(
                    card.payload.giftCard?.brand || card.payload.giftCard?.code,
                  );
                  const isEditing = editingId === card.id;
                  const isConfirmDelete = confirmDeleteId === card.id;

                  return (
                    <article
                      key={card.id}
                      data-saved-card={card.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-black/10 bg-white/95 p-3.5 shadow-sm transition hover:shadow-md dark:border-white/12 dark:bg-white/[0.05]"
                    >
                      <div className="flex gap-3.5">
                        <Link
                          href={`/compose?card=${encodeURIComponent(card.id)}`}
                          className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl border border-black/10 bg-neutral-100 shadow-xs"
                          aria-label={`Open ${card.name}`}
                        >
                          <MiniCardThumbnail
                            theme={theme}
                            customCoverDataUrl={card.payload.customCoverDataUrl}
                          />
                        </Link>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            {isEditing ? (
                              <input
                                type="text"
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") commitRename(card.id);
                                  if (e.key === "Escape") setEditingId(null);
                                }}
                                onBlur={() => commitRename(card.id)}
                                autoFocus
                                className="w-full rounded-lg border border-black/20 bg-white px-2 py-0.5 text-xs font-semibold text-neutral-900 focus:outline-none dark:border-white/25 dark:bg-neutral-800 dark:text-white"
                              />
                            ) : (
                              <div className="flex items-start justify-between gap-1">
                                <h3 className="line-clamp-1 text-[14px] font-semibold text-neutral-900 dark:text-white">
                                  {card.name}
                                </h3>
                                <button
                                  type="button"
                                  aria-label={`Rename ${card.name}`}
                                  onClick={() => {
                                    setEditingId(card.id);
                                    setEditingName(card.name);
                                  }}
                                  className="rounded p-1 text-neutral-400 hover:bg-black/6 hover:text-neutral-700 dark:hover:bg-white/10 dark:hover:text-white"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              </div>
                            )}

                            <p className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                              {theme.name}
                            </p>
                            <p className="mt-0.5 text-[10.5px] text-neutral-400 dark:text-neutral-500">
                              Updated {formatSavedTimestamp(card.updatedAt)}
                            </p>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-1 text-[10px] font-medium text-neutral-600 dark:text-neutral-300">
                            {hasMusic && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/12 px-2 py-0.5 text-rose-700 dark:text-rose-300">
                                <Music className="h-2.5 w-2.5" />
                                <span>Music</span>
                              </span>
                            )}
                            {stickerCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/12 px-2 py-0.5 text-amber-800 dark:text-amber-300">
                                <Sticker className="h-2.5 w-2.5" />
                                <span>{stickerCount}</span>
                              </span>
                            )}
                            {hasGift && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-emerald-800 dark:text-emerald-300">
                                <Gift className="h-2.5 w-2.5" />
                                <span>Gift</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-black/8 pt-2.5 dark:border-white/10">
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/compose?card=${encodeURIComponent(card.id)}`}
                            className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </Link>
                          <Link
                            href={`/card${viewHash}`}
                            className="inline-flex items-center gap-1 rounded-full bg-black/6 px-2.5 py-1 text-[11px] font-semibold text-neutral-800 transition hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Preview</span>
                          </Link>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Export this card (.json)"
                            onClick={() => handleExportSingleCard(card)}
                            className="rounded-full p-1.5 text-neutral-500 transition hover:bg-black/6 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Duplicate card"
                            onClick={() => {
                              duplicateSavedCard(card.id);
                              flashToast("Card duplicated");
                            }}
                            className="rounded-full p-1.5 text-neutral-500 transition hover:bg-black/6 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          {isConfirmDelete ? (
                            <button
                              type="button"
                              onClick={() => {
                                deleteSavedCard(card.id);
                                setConfirmDeleteId(null);
                                flashToast("Card deleted");
                              }}
                              className="rounded-full bg-rose-600 px-2 py-0.5 text-[10.5px] font-semibold text-white hover:bg-rose-700"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              title="Delete card"
                              onClick={() => setConfirmDeleteId(card.id)}
                              className="rounded-full p-1.5 text-neutral-500 transition hover:bg-rose-500/12 hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* New Card Wizard Modal */}
      <NewCardWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
      />

      {/* On-Demand iOS Tips Modal */}
      {tipsOpen && (
        <div
          onClick={() => setTipsOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Start Tips"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-[30px]"
          >
            <QuickStartTips onClose={() => setTipsOpen(false)} />
          </div>
        </div>
      )}

      {/* Cookie Preference Modal (when clicked from top pill) */}
      {cookieModalOpen && (
        <div
          onClick={() => setCookieModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Browser Save Cookie Preference"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[26px] border border-white/25 bg-[#fbfbfa]/95 p-6 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cookie className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-[16px] font-semibold text-neutral-900 dark:text-white">
                  Browser Save Cookie
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCookieModalOpen(false)}
                aria-label="Close"
                className="rounded-full p-1 text-neutral-500 hover:bg-black/8 dark:text-neutral-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-[13px] leading-relaxed text-neutral-600 dark:text-neutral-300">
              This cookie is strictly used to keep your greeting cards saved locally in this
              browser so you don&apos;t lose multiple drafts.{" "}
              <strong className="font-semibold text-neutral-900 dark:text-white">
                It is NOT a tracking cookie
              </strong>{" "}
              and sends nothing to third-party sites.
            </p>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSaveConsent("declined");
                  setCookieModalOpen(false);
                  flashToast("Session-only mode enabled");
                }}
                className="rounded-full border border-black/12 px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-black/5 dark:border-white/15 dark:text-neutral-200"
              >
                Session Only
              </button>
              <button
                type="button"
                onClick={() => {
                  setSaveConsent("accepted");
                  setCookieModalOpen(false);
                  flashToast("Local browser save enabled");
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Save Cards Locally</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
