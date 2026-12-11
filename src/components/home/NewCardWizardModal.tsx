"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Palette,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { createBlankCardPayload, type CardPayload } from "@/lib/cardState";
import { ENVELOPE_THEMES, type EnvelopeThemeId } from "@/lib/envelopes";
import {
  COVER_IMAGE_GUIDELINES,
  fileToOptimizedDataUrl,
  inspectCoverImageFile,
} from "@/lib/imageUpload";
import { DEFAULT_MUSIC_TRACK_ID } from "@/lib/music";
import { getAvailableThemes, PREFERRED_DEFAULT_THEME_ID } from "@/lib/themes";
import {
  generateCardId,
  getSaveConsent,
  upsertSavedCard,
} from "@/lib/workspaceStorage";
import type { CardTheme } from "@/themes/types";
import { useEscapeKey } from "@/lib/useEscapeKey";

interface NewCardWizardModalProps {
  open: boolean;
  onClose: () => void;
}

type WizardStep = "choose" | "theme" | "scratch-envelope" | "scratch-cover";

interface BlankCoverPreset {
  id: string;
  label: string;
  bgHex: string;
  borderHex: string;
  accentHex: string;
  textHex: string;
}

const BLANK_COVER_PRESETS: BlankCoverPreset[] = [
  {
    id: "ivory-linen",
    label: "Warm Ivory",
    bgHex: "#FAF6EE",
    borderHex: "#D6C5A3",
    accentHex: "#B68B42",
    textHex: "#3E3022",
  },
  {
    id: "blush-rose",
    label: "Soft Blush",
    bgHex: "#FFF2F5",
    borderHex: "#E8B4C2",
    accentHex: "#DB2777",
    textHex: "#5C2236",
  },
  {
    id: "midnight-foil",
    label: "Midnight Gold",
    bgHex: "#101E36",
    borderHex: "#3B5B8C",
    accentHex: "#E2C378",
    textHex: "#F8FAFC",
  },
  {
    id: "sage-botanical",
    label: "Sage Linen",
    bgHex: "#F1F5EE",
    borderHex: "#B0C4A8",
    accentHex: "#4D7C0F",
    textHex: "#2B3A29",
  },
  {
    id: "kraft-craft",
    label: "Warm Kraft",
    bgHex: "#D9B99B",
    borderHex: "#A9825E",
    accentHex: "#FDF8EE",
    textHex: "#3D2817",
  },
  {
    id: "cloud-lavender",
    label: "Cloud Lavender",
    bgHex: "#F6F2FF",
    borderHex: "#D3C2F7",
    accentHex: "#7C3AED",
    textHex: "#3B1D5E",
  },
];

function buildBlankCoverSvgDataUrl(preset: BlankCoverPreset): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <rect width="420" height="580" fill="${preset.bgHex}" />
  <rect x="20" y="20" width="380" height="540" rx="16" fill="none" stroke="${preset.borderHex}" stroke-width="1.5" />
  <rect x="30" y="30" width="360" height="520" rx="12" fill="none" stroke="${preset.borderHex}" stroke-width="0.7" opacity="0.65" />
  <path d="M 210 198 L 214 212 L 228 216 L 214 220 L 210 234 L 206 220 L 192 216 L 206 212 Z" fill="${preset.accentHex}" opacity="0.6" />
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function ThemeThumb({ theme }: { theme: CardTheme }) {
  const svg = useMemo(() => theme.renderCoverBaseSvg(), [theme]);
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
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function NewCardWizardModal({
  open,
  onClose,
}: NewCardWizardModalProps) {
  const router = useRouter();
  const themes = useMemo(() => getAvailableThemes(), []);
  const artistThemes = useMemo(
    () => themes.filter((t) => !t.isPrivate && Boolean(t.artist)),
    [themes],
  );
  const nonArtistThemes = useMemo(
    () => themes.filter((t) => t.isPrivate || !t.artist),
    [themes],
  );
  const envelopeChoices = useMemo(
    () => ENVELOPE_THEMES.filter((e) => e.id !== "match" && e.spec),
    [],
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<WizardStep>("choose");
  const [selectedEnvelopeId, setSelectedEnvelopeId] =
    useState<EnvelopeThemeId>("crimson");
  const [selectedBlankCoverId, setSelectedBlankCoverId] = useState<string>(
    BLANK_COVER_PRESETS[0].id,
  );
  const [uploadedCoverUrl, setUploadedCoverUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [coverDimensionWarning, setCoverDimensionWarning] = useState<string | null>(null);

  const handleClose = () => {
    setStep("choose");
    setUploadError(null);
    setCoverDimensionWarning(null);
    onClose();
  };

  useEscapeKey(open, handleClose);

  if (!open) return null;

  const handleSelectTheme = (themeId: string) => {
    handleClose();
    router.push(`/compose?new=1&theme=${encodeURIComponent(themeId)}`);
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError(null);
    setCoverDimensionWarning(null);
    try {
      const [dataUrl, inspection] = await Promise.all([
        fileToOptimizedDataUrl(file),
        inspectCoverImageFile(file).catch(() => null),
      ]);
      setUploadedCoverUrl(dataUrl);
      setCoverDimensionWarning(inspection?.warning ?? null);
    } catch {
      setUploadError("Could not read that image. Try a PNG or JPG photo.");
    }
  };

  const handleFinishScratch = () => {
    const preset =
      BLANK_COVER_PRESETS.find((p) => p.id === selectedBlankCoverId) ??
      BLANK_COVER_PRESETS[0];
    const coverDataUrl =
      uploadedCoverUrl ?? buildBlankCoverSvgDataUrl(preset);

    const payload: CardPayload = {
      ...createBlankCardPayload(PREFERRED_DEFAULT_THEME_ID),
      envelopeThemeId: selectedEnvelopeId,
      customCoverDataUrl: coverDataUrl,
      greetingHeadline: "For You",
      greetingBody: "",
      signature: "",
      musicTrackId: DEFAULT_MUSIC_TRACK_ID,
    };

    if (getSaveConsent() === "accepted") {
      const record = upsertSavedCard({
        id: generateCardId(),
        name: "Custom Card",
        payload,
      });
      handleClose();
      router.push(`/compose?card=${encodeURIComponent(record.id)}`);
      return;
    }

    try {
      window.sessionStorage.setItem(
        "postd-pending-scratch-card",
        JSON.stringify(payload),
      );
    } catch {
      // Ignore storage quota restrictions
    }
    handleClose();
    router.push("/compose?scratch=1");
  };

  const backStep: WizardStep | null =
    step === "theme"
      ? "choose"
      : step === "scratch-envelope"
        ? "choose"
        : step === "scratch-cover"
          ? "scratch-envelope"
          : null;

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2.5 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Start a New Card"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-white/25 bg-[#fbfbfa]/95 shadow-[0_28px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:rounded-[28px] dark:border-white/15 dark:bg-[#161618]/95"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-black/8 px-4 py-3 sm:px-5 sm:py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            {backStep && (
              <button
                type="button"
                onClick={() => setStep(backStep)}
                aria-label="Go back"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/6 text-neutral-700 transition hover:bg-black/12 dark:bg-white/10 dark:text-neutral-200 dark:hover:bg-white/18"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <h2 className="text-[16px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                {step === "choose" && "Start a New Card"}
                {step === "theme" && "Choose a Theme"}
                {step === "scratch-envelope" && "Step 1: Pick an Envelope"}
                {step === "scratch-cover" && "Step 2: Pick a Front Cover"}
              </h2>
              <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
                {step === "choose" &&
                  "Pick a ready-made illustration or design every piece yourself"}
                {step === "theme" &&
                  "Tap any theme to open it right in Compose"}
                {step === "scratch-envelope" &&
                  "Choose the envelope style your recipient opens first"}
                {step === "scratch-cover" &&
                  "Upload your own artwork or start on a clean blank cardstock"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/6 text-neutral-600 transition hover:bg-black/12 dark:bg-white/10 dark:text-neutral-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5">
          {step === "choose" && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <button
                type="button"
                data-wizard-choice="theme"
                onClick={() => setStep("theme")}
                className="group flex flex-col justify-between gap-4 rounded-2xl border border-black/10 bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#FA2D48]/50 hover:shadow-md dark:border-white/12 dark:bg-white/[0.05]"
              >
                <div className="space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FA2D48] to-[#D6002F] text-white shadow-sm">
                    <Palette className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-[15.5px] font-semibold text-neutral-900 dark:text-white">
                      Choose from a Theme
                    </h3>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                      Start with illustrated cover art, matching envelope colors, and curated card finishes.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FA2D48]">
                  <span>Browse themes</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>

              <button
                type="button"
                data-wizard-choice="scratch"
                onClick={() => setStep("scratch-envelope")}
                className="group flex flex-col justify-between gap-4 rounded-2xl border border-black/10 bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-neutral-900/40 hover:shadow-md dark:border-white/12 dark:bg-white/[0.05]"
              >
                <div className="space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-neutral-800 to-neutral-950 text-white shadow-sm dark:from-white dark:to-neutral-200 dark:text-neutral-900">
                    <Wand2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-[15.5px] font-semibold text-neutral-900 dark:text-white">
                      Build from Scratch
                    </h3>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                      Pick your envelope color, choose or upload your own front cover, then draw and add stickers freely.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-900 dark:text-white">
                  <span>Pick envelope &amp; cover</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            </div>
          )}

          {step === "theme" && (
            <div className="space-y-4">
              {artistThemes.length > 0 && (
                <div>
                  <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400">
                    Featured Artists
                  </h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {artistThemes.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        data-wizard-theme={t.id}
                        onClick={() => handleSelectTheme(t.id)}
                        className="group flex flex-col rounded-2xl border border-amber-500/25 bg-white p-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-md dark:border-amber-400/20 dark:bg-white/[0.05]"
                      >
                        <div className="aspect-[5/7.18] w-full overflow-hidden rounded-xl border border-black/8 bg-neutral-100">
                          <ThemeThumb theme={t} />
                        </div>
                        <span className="mt-2 line-clamp-1 text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
                          {t.name}
                        </span>
                        <span className="line-clamp-1 text-[10.5px] font-medium text-amber-700 dark:text-amber-300">
                          Art by {t.artist!.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                {artistThemes.length > 0 && (
                  <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400">
                    Starter Themes &amp; Collections
                  </h3>
                )}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {nonArtistThemes.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      data-wizard-theme={t.id}
                      onClick={() => handleSelectTheme(t.id)}
                      className="group flex flex-col rounded-2xl border border-black/10 bg-white p-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/12 dark:bg-white/[0.05]"
                    >
                      <div className="aspect-[5/7.18] w-full overflow-hidden rounded-xl border border-black/8 bg-neutral-100">
                        <ThemeThumb theme={t} />
                      </div>
                      <span className="mt-2 line-clamp-1 text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
                        {t.name}
                      </span>
                      <span className="line-clamp-1 text-[10.5px] text-neutral-500 dark:text-neutral-400">
                        {t.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === "scratch-envelope" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                {envelopeChoices.map((env) => {
                  const spec = env.spec!;
                  const selected = selectedEnvelopeId === env.id;
                  return (
                    <button
                      key={env.id}
                      type="button"
                      data-scratch-envelope={env.id}
                      onClick={() => setSelectedEnvelopeId(env.id)}
                      className={`relative flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 transition sm:gap-2 sm:p-3 ${
                        selected
                          ? "border-[#FA2D48] bg-[#FA2D48]/[0.06] shadow-sm dark:bg-[#FA2D48]/[0.14]"
                          : "border-black/10 bg-white hover:bg-neutral-50 dark:border-white/12 dark:bg-white/[0.05]"
                      }`}
                    >
                      {/* Miniature Sealed Envelope Preview */}
                      <div
                        className="relative h-12 w-20 overflow-hidden rounded-lg border border-black/15 shadow-xs sm:h-16 sm:w-24"
                        style={{ backgroundColor: spec.colorHex }}
                      >
                        <div
                          className="absolute inset-x-0 top-0 h-6 sm:h-8"
                          style={{
                            backgroundColor: spec.flapColorHex,
                            clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                          }}
                        />
                        <span
                          className="absolute top-[16px] left-1/2 flex h-3.5 w-3.5 -translate-x-1/2 items-center justify-center rounded-full border border-white/30 text-[7px] text-white shadow sm:top-[22px] sm:h-4 sm:w-4 sm:text-[8px]"
                          style={{ backgroundColor: spec.sealHex }}
                        >
                          ✦
                        </span>
                      </div>

                      <span className="text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
                        {env.label}
                      </span>
                      {env.artist && (
                        <span className="text-[10px] font-medium text-amber-700 dark:text-amber-300">
                          by {env.artist.name}
                        </span>
                      )}
                      {selected && (
                        <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#FA2D48] text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === "scratch-cover" && (
            <div className="space-y-4">
              {/* Upload Custom Cover Photo */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-black/15 bg-black/[0.02] p-4 dark:border-white/15 dark:bg-white/[0.04]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900">
                    <Upload className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-neutral-900 dark:text-white">
                      Upload Your Own Front Cover
                    </p>
                    <p
                      data-cover-resolution-hint="true"
                      className="text-[11px] text-neutral-600 dark:text-neutral-300"
                    >
                      Recommended: {COVER_IMAGE_GUIDELINES.recommendedWidth} × {COVER_IMAGE_GUIDELINES.recommendedHeight} px ({COVER_IMAGE_GUIDELINES.aspectLabel}) · Min {COVER_IMAGE_GUIDELINES.minWidth} × {COVER_IMAGE_GUIDELINES.minHeight} px
                    </p>
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadCover}
                  className="hidden"
                />

                <div className="flex items-center gap-2">
                  {uploadedCoverUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setUploadedCoverUrl(null);
                        setCoverDimensionWarning(null);
                      }}
                      className="rounded-full px-3 py-1.5 text-[11.5px] font-semibold text-rose-600 hover:bg-rose-500/10"
                    >
                      Use Cardstock Instead
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-full bg-[#FA2D48] px-4 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#e11d48]"
                  >
                    {uploadedCoverUrl ? "Change Photo" : "Upload Photo"}
                  </button>
                </div>
              </div>

              {uploadError && (
                <p className="text-xs font-medium text-rose-600">{uploadError}</p>
              )}

              {uploadedCoverUrl ? (
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-black/10 bg-white p-4 dark:border-white/12 dark:bg-white/[0.04]">
                  <div className="aspect-[5/7.18] w-36 overflow-hidden rounded-xl border border-black/10 shadow-md">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={uploadedCoverUrl}
                      alt="Uploaded custom cover"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <p className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
                    Custom cover image ready
                  </p>
                  {coverDimensionWarning && (
                    <p
                      role="status"
                      data-cover-dimension-warning="true"
                      className="rounded-xl bg-amber-500/12 px-3 py-1.5 text-center text-[11px] font-medium text-amber-800 dark:text-amber-300"
                    >
                      {coverDimensionWarning}
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Or pick a clean blank cardstock
                  </p>
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                    {BLANK_COVER_PRESETS.map((preset) => {
                      const selected = selectedBlankCoverId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-scratch-cover={preset.id}
                          onClick={() => setSelectedBlankCoverId(preset.id)}
                          className={`relative flex flex-col items-center gap-1.5 rounded-2xl border p-2 transition ${
                            selected
                              ? "border-[#FA2D48] bg-[#FA2D48]/[0.06] shadow-xs dark:bg-[#FA2D48]/[0.14]"
                              : "border-black/10 bg-white hover:bg-neutral-50 dark:border-white/12 dark:bg-white/[0.04]"
                          }`}
                        >
                          <div
                            className="flex aspect-[5/7.18] w-full items-center justify-center rounded-lg border shadow-inner"
                            style={{
                              backgroundColor: preset.bgHex,
                              borderColor: preset.borderHex,
                            }}
                          >
                            <Sparkles
                              className="h-4 w-4 opacity-70"
                              style={{ color: preset.accentHex }}
                            />
                          </div>
                          <span className="line-clamp-1 text-[10.5px] font-semibold text-neutral-800 dark:text-neutral-200">
                            {preset.label}
                          </span>
                          {selected && (
                            <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#FA2D48] text-white">
                              <Check className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          )}
        </div>

        {step === "scratch-envelope" && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-black/8 bg-white/85 px-4 py-2.5 sm:px-5 sm:py-3 dark:border-white/10 dark:bg-neutral-900/85">
            <span className="truncate text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Selected:{" "}
              <strong className="text-neutral-900 dark:text-white">
                {envelopeChoices.find((e) => e.id === selectedEnvelopeId)?.label ?? "Envelope"}
              </strong>
            </span>
            <button
              type="button"
              data-scratch-next="cover"
              onClick={() => setStep("scratch-cover")}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
            >
              <span>Next: Front Cover</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {step === "scratch-cover" && (
          <div className="flex shrink-0 items-center justify-end border-t border-black/8 bg-white/85 px-4 py-2.5 sm:px-5 sm:py-3 dark:border-white/10 dark:bg-neutral-900/85">
            <button
              type="button"
              data-scratch-start="true"
              onClick={handleFinishScratch}
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
            >
              <span>Start Creating</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
