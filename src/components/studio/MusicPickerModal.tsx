"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  Disc3,
  Info,
  Loader2,
  Music2,
  Pause,
  Play,
  Repeat,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Upload,
  VolumeX,
} from "lucide-react";
import type { CustomAudioSnippet } from "@/lib/customOverrides";
import {
  type CustomYoutubeInput,
  getDefaultPlaybackForTrack,
  getMusicTrackById,
  getSuggestedTracksForTheme,
  getTrackArtworkUrl,
  LIBRARY_SHELVES,
  type LibraryShelfId,
  looksLikeGameOstTitle,
  MUSIC_TRACKS,
  type MusicLoopMode,
  type MusicPlaybackSettings,
  type MusicTrackDefinition,
  type MusicTrackId,
  parseDurationLabelToSec,
  parseYoutubeVideoId,
  seekMusicTo,
  startMusicTrack,
  stopMusic,
  syncMusicVolume,
  type ThemeSuggestionInput,
  useMusicState,
} from "@/lib/music";
import { useEscapeKey } from "@/lib/useEscapeKey";
import { useViewportProfile } from "@/lib/useViewportProfile";
import {
  analyzeAudioUrlSmartBgm,
  setMasterVolume,
  setSoundCheckEnabled,
  useMasterVolume,
  useSoundCheck,
} from "@/lib/sound";

interface YouTubeSearchResultItem {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  thumbnail: string;
}

interface MusicPickerModalProps {
  open: boolean;
  theme?: ThemeSuggestionInput | null;
  selectedTrackId: MusicTrackId;
  customAudio: CustomAudioSnippet | null;
  customYoutube?: CustomYoutubeInput;
  musicPlayback?: MusicPlaybackSettings;
  onSelectTrack: (
    trackId: MusicTrackId,
    customYt?: CustomYoutubeInput,
    playback?: MusicPlaybackSettings,
  ) => void;
  onSaveCustomAudio: (snippet: CustomAudioSnippet | null) => void;
  onClose: () => void;
}

type MusicTab = "library" | "youtube" | "upload";

const YT_SEARCH_PROMPTS = [
  "Studio Ghibli piano",
  "Animal Crossing OST",
  "Cozy coffee shop lofi",
  "Undertale BGM",
  "Chopin nocturne",
  "Happy birthday acoustic",
];

const JAZZ_HOLIDAY_CATEGORIES = new Set(["peanuts"]);
const GAME_OST_CATEGORIES = new Set([
  "undertale",
  "minecraft",
  "stardew",
  "celeste",
  "nintendo",
]);

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, "0")}`;
}

function parseTimeInput(raw: string): number | undefined {
  const cleaned = raw.trim();
  if (!cleaned) return undefined;
  if (cleaned.includes(":")) {
    const parts = cleaned.split(":").map((p) => Number.parseInt(p, 10));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return undefined;
  }
  const n = Number.parseInt(cleaned, 10);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function TrackArtwork({
  artworkUrl,
  gradient,
  title,
  playing,
  sizeClass = "h-12 w-12 rounded-xl",
}: {
  artworkUrl: string | null;
  gradient?: string;
  title: string;
  playing: boolean;
  sizeClass?: string;
}) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-black/10 bg-neutral-900 shadow-sm dark:border-white/15 ${sizeClass}`}
      style={!artworkUrl ? { background: gradient ?? "linear-gradient(135deg, #334155, #0F172A)" } : undefined}
    >
      {artworkUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={artworkUrl}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-white/85">
          <Disc3 className={`h-5 w-5 ${playing ? "animate-spin" : ""}`} />
        </div>
      )}

      {/* Play/Pause Frosted Pill Overlay */}
      <div
        className={`absolute inset-0 flex items-center justify-center transition ${
          playing
            ? "bg-black/45 opacity-100"
            : "bg-black/35 opacity-0 group-hover:opacity-100"
        }`}
      >
        {playing ? (
          <div className="flex items-end gap-[2.5px]">
            <span className="h-2.5 w-[2.5px] animate-pulse rounded-full bg-white" />
            <span className="h-4 w-[2.5px] animate-pulse rounded-full bg-white [animation-delay:150ms]" />
            <span className="h-3 w-[2.5px] animate-pulse rounded-full bg-white [animation-delay:300ms]" />
          </div>
        ) : (
          <Play className="h-4 w-4 fill-white text-white drop-shadow" />
        )}
      </div>
    </div>
  );
}

export function MusicPickerModal({
  open,
  theme,
  selectedTrackId,
  customAudio,
  customYoutube,
  musicPlayback,
  onSelectTrack,
  onSaveCustomAudio,
  onClose,
}: MusicPickerModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrubberRef = useRef<HTMLDivElement>(null);
  const smartBgmReqRef = useRef(0);
  const musicState = useMusicState();
  const volumePct = Math.round(useMasterVolume() * 100);
  const soundCheckEnabled = useSoundCheck();

  const [bgmAnalysisStatus, setBgmAnalysisStatus] = useState<{
    trackKey: string;
    loading: boolean;
    reason?: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<MusicTab>(() => {
    if (customAudio) return "upload";
    if (selectedTrackId === "yt-custom") return "youtube";
    return "library";
  });
  const [shelf, setShelf] = useState<LibraryShelfId>("suggested");
  const [librarySearch, setLibrarySearch] = useState("");
  const [soundCheckInfoOpen, setSoundCheckInfoOpen] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const vp = useViewportProfile();
  const showFullAudioControls = !vp.isCompactWidth || mobileControlsOpen;

  const [customMaxStart, setCustomMaxStart] = useState(45);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // In-page Live YouTube Search state
  const [ytQuery, setYtQuery] = useState("");
  const [ytLoading, setYtLoading] = useState(false);
  const [ytSearchError, setYtSearchError] = useState<string | null>(null);
  const [ytResults, setYtResults] = useState<YouTubeSearchResultItem[]>([]);

  // Direct link & custom title state
  const [ytUrlInput, setYtUrlInput] = useState(
    customYoutube?.videoId ? `https://www.youtube.com/watch?v=${customYoutube.videoId}` : "",
  );
  const [ytTitleInput, setYtTitleInput] = useState(customYoutube?.title ?? "");
  const [ytUrlError, setYtUrlError] = useState<string | null>(null);

  const [draftTimeEdits, setDraftTimeEdits] = useState<{
    trackKey: string;
    start?: string;
    end?: string;
    loopReturn?: string;
  } | null>(null);

  const activeDefinition = useMemo(
    () => getMusicTrackById(selectedTrackId),
    [selectedTrackId],
  );

  const effectivePlayback = useMemo<MusicPlaybackSettings>(
    () => musicPlayback ?? getDefaultPlaybackForTrack(activeDefinition, customYoutube),
    [musicPlayback, activeDefinition, customYoutube],
  );

  const currentTrackKey = `${selectedTrackId}:${customYoutube?.videoId ?? ""}`;
  const startText =
    draftTimeEdits?.trackKey === currentTrackKey && draftTimeEdits.start !== undefined
      ? draftTimeEdits.start
      : formatSec(effectivePlayback.startSec ?? 0);
  const endText =
    draftTimeEdits?.trackKey === currentTrackKey && draftTimeEdits.end !== undefined
      ? draftTimeEdits.end
      : typeof effectivePlayback.endSec === "number"
        ? formatSec(effectivePlayback.endSec)
        : "";
  const loopReturnText =
    draftTimeEdits?.trackKey === currentTrackKey && draftTimeEdits.loopReturn !== undefined
      ? draftTimeEdits.loopReturn
      : formatSec(effectivePlayback.loopStartSec ?? effectivePlayback.startSec ?? 0);

  const themeSuggestions = useMemo(
    () => getSuggestedTracksForTheme(theme),
    [theme],
  );

  const isMusicOff = !customAudio && selectedTrackId === "none";

  const filteredTracks = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    if (q) {
      return MUSIC_TRACKS.filter((track) => {
        if (track.source === "none") return false;
        return (
          track.title.toLowerCase().includes(q) ||
          track.subtitle.toLowerCase().includes(q) ||
          (track.game?.toLowerCase().includes(q) ?? false) ||
          track.vibeTag.toLowerCase().includes(q)
        );
      });
    }

    if (shelf === "suggested") {
      return themeSuggestions.tracks;
    }

    return MUSIC_TRACKS.filter((track) => {
      if (track.source === "none") return false;
      if (shelf === "lofi-ghibli" && track.category !== "lofi-ghibli") return false;
      if (shelf === "classical" && track.category !== "classical") return false;
      if (shelf === "jazz-holiday" && !JAZZ_HOLIDAY_CATEGORIES.has(track.category)) {
        return false;
      }
      if (shelf === "game-ost" && !GAME_OST_CATEGORIES.has(track.category)) {
        return false;
      }
      return true;
    });
  }, [shelf, librarySearch, themeSuggestions]);

  const handleClose = () => {
    stopMusic();
    onClose();
  };

  useEscapeKey(open, handleClose);

  if (!open) return null;

  const handleTogglePlayTrack = (
    track: MusicTrackDefinition,
    selectToo = false,
  ) => {
    const isThisPlaying =
      musicState.isPlaying && !musicState.isCustomAudio && musicState.trackId === track.id;

    if (selectToo) {
      if (!customAudio && selectedTrackId === track.id && isThisPlaying) {
        stopMusic();
        return;
      }
      onSaveCustomAudio(null);
      const nextPlayback =
        !customAudio && track.id === selectedTrackId && musicPlayback
          ? musicPlayback
          : getDefaultPlaybackForTrack(track);
      setDraftTimeEdits(null);
      onSelectTrack(track.id, undefined, nextPlayback);
      if (track.source === "none") {
        stopMusic();
      } else {
        startMusicTrack(track.id, null, customYoutube, nextPlayback);
        if (
          track.isGameOst &&
          nextPlayback.loopMode === "bgm" &&
          nextPlayback.endSec === undefined
        ) {
          void runSmartBgmAnalysis(track.id, undefined, nextPlayback, false);
        }
      }
      return;
    }

    if (isThisPlaying) {
      stopMusic();
      return;
    }

    const playbackToUse =
      track.id === selectedTrackId && musicPlayback
        ? musicPlayback
        : getDefaultPlaybackForTrack(track);
    startMusicTrack(track.id, null, customYoutube, playbackToUse);
  };

  const updateActivePlayback = (next: MusicPlaybackSettings, replayIfPlaying = true) => {
    onSelectTrack(selectedTrackId, customYoutube, next);
    if (
      replayIfPlaying &&
      musicState.isPlaying &&
      !musicState.isCustomAudio &&
      musicState.trackId === selectedTrackId
    ) {
      startMusicTrack(selectedTrackId, null, customYoutube, next);
    }
  };

  const handleYoutubeSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? ytQuery).trim();
    if (queryOverride) setYtQuery(queryOverride);
    if (q.length < 2) {
      setYtSearchError("Type a song, artist, or game name (at least 2 characters).");
      return;
    }
    setYtLoading(true);
    setYtSearchError(null);
    try {
      const res = await fetch(`/api/youtube-search?q=${encodeURIComponent(q)}`);
      const json = (await res.json()) as {
        results?: YouTubeSearchResultItem[];
        error?: string;
      };
      if (!res.ok) {
        setYtSearchError(json.error || "YouTube search failed.");
        setYtResults([]);
        return;
      }
      const list = json.results ?? [];
      setYtResults(list);
      if (list.length === 0) {
        setYtSearchError(`No videos found for "${q}".`);
      }
    } catch {
      setYtSearchError("Could not search YouTube right now. You can paste a URL below.");
    } finally {
      setYtLoading(false);
    }
  };

  const runSmartBgmAnalysis = async (
    trackId: MusicTrackId,
    targetCustomYt: CustomYoutubeInput | undefined,
    basePlayback: MusicPlaybackSettings,
    forceApplyMode: boolean,
  ) => {
    const def = getMusicTrackById(trackId);
    const reqId = ++smartBgmReqRef.current;
    const targetKey = `${trackId}:${targetCustomYt?.videoId ?? ""}`;
    setBgmAnalysisStatus({ trackKey: targetKey, loading: true });

    try {
      if (def.source === "youtube") {
        const videoId =
          trackId === "yt-custom" ? targetCustomYt?.videoId : def.youtubeId;
        if (!videoId) {
          setBgmAnalysisStatus(null);
          return;
        }
        const res = await fetch(`/api/youtube-bgm?v=${encodeURIComponent(videoId)}`);
        if (!res.ok || smartBgmReqRef.current !== reqId) {
          if (smartBgmReqRef.current === reqId) setBgmAnalysisStatus(null);
          return;
        }
        const analysis = (await res.json()) as {
          durationSec?: number;
          startSec?: number;
          endSec?: number;
          loopStartSec?: number;
          isBgmCandidate?: boolean;
          reason?: string;
        };
        if (smartBgmReqRef.current !== reqId) return;

        const dur =
          typeof analysis.durationSec === "number" && analysis.durationSec > 0
            ? analysis.durationSec
            : targetCustomYt?.durationSec ?? def.durationSec ?? 0;

        const useBgmMode =
          forceApplyMode ||
          basePlayback.loopMode === "bgm" ||
          Boolean(analysis.isBgmCandidate);

        const nextStart =
          typeof analysis.startSec === "number"
            ? analysis.startSec
            : basePlayback.startSec ?? 0;
        const nextEnd =
          typeof analysis.endSec === "number" && analysis.endSec > nextStart + 2
            ? analysis.endSec
            : dur > 10
              ? Math.max(nextStart + 4, dur - Math.min(4, Math.max(2, Math.round(dur * 0.018))))
              : basePlayback.endSec;
        const nextLoopReturn =
          typeof analysis.loopStartSec === "number"
            ? analysis.loopStartSec
            : def.bgmLoopStartSec ?? (nextStart > 0 ? nextStart : 3);

        const nextYt =
          trackId === "yt-custom" && targetCustomYt
            ? {
                ...targetCustomYt,
                ...(dur > 0 ? { durationSec: dur } : {}),
              }
            : targetCustomYt;

        const nextPlayback: MusicPlaybackSettings = {
          ...(nextStart > 0 ? { startSec: nextStart } : {}),
          ...(nextEnd !== undefined ? { endSec: nextEnd } : {}),
          loopMode: useBgmMode ? "bgm" : basePlayback.loopMode,
          ...(useBgmMode ? { loopStartSec: nextLoopReturn } : {}),
        };

        setDraftTimeEdits(null);
        setBgmAnalysisStatus({
          trackKey: targetKey,
          loading: false,
          reason: analysis.reason || "Smart BGM loop tuned",
        });
        onSelectTrack(trackId, nextYt, nextPlayback);
        startMusicTrack(trackId, null, nextYt, nextPlayback);
        return;
      }

      if (def.source === "mp3" && def.audioPath) {
        const analysis = await analyzeAudioUrlSmartBgm(def.audioPath);
        if (!analysis || smartBgmReqRef.current !== reqId) {
          if (smartBgmReqRef.current === reqId) setBgmAnalysisStatus(null);
          return;
        }
        const nextPlayback: MusicPlaybackSettings = {
          ...(analysis.startSec > 0 ? { startSec: analysis.startSec } : {}),
          endSec: analysis.endSec,
          loopMode: "bgm",
          loopStartSec: analysis.loopStartSec,
        };
        setDraftTimeEdits(null);
        setBgmAnalysisStatus({
          trackKey: targetKey,
          loading: false,
          reason: analysis.reason,
        });
        onSelectTrack(trackId, targetCustomYt, nextPlayback);
        startMusicTrack(trackId, null, targetCustomYt, nextPlayback);
        return;
      }

      setBgmAnalysisStatus(null);
    } catch {
      if (smartBgmReqRef.current === reqId) setBgmAnalysisStatus(null);
    }
  };

  const handlePickSearchResult = (item: YouTubeSearchResultItem) => {
    const durationSec = parseDurationLabelToSec(item.duration);
    const isOst = looksLikeGameOstTitle(item.title);
    const tailTrim =
      durationSec && durationSec > 10
        ? Math.min(4, Math.max(2, Math.round(durationSec * 0.018)))
        : 0;
    const instantEnd =
      durationSec && durationSec > 10
        ? Math.max(4, durationSec - tailTrim)
        : undefined;
    const nextYt: CustomYoutubeInput = {
      videoId: item.videoId,
      title: item.title,
      startSec: 0,
      ...(durationSec ? { durationSec } : {}),
    };
    const nextPlayback: MusicPlaybackSettings = {
      startSec: 0,
      ...(isOst && instantEnd !== undefined ? { endSec: instantEnd } : {}),
      loopMode: isOst ? "bgm" : "loop",
      ...(isOst ? { loopStartSec: 3 } : {}),
    };
    setYtUrlInput(`https://www.youtube.com/watch?v=${item.videoId}`);
    setYtTitleInput(item.title);
    setDraftTimeEdits(null);
    onSaveCustomAudio(null);
    onSelectTrack("yt-custom", nextYt, nextPlayback);
    startMusicTrack("yt-custom", null, nextYt, nextPlayback);
    void runSmartBgmAnalysis("yt-custom", nextYt, nextPlayback, false);
  };

  const handleApplyCustomYoutubeUrl = () => {
    const parsedId = parseYoutubeVideoId(ytUrlInput);
    if (!parsedId) {
      setYtUrlError("Paste a valid YouTube or youtu.be link.");
      return;
    }
    setYtUrlError(null);
    const title = ytTitleInput.trim() || "Custom Soundtrack";
    const isOst = looksLikeGameOstTitle(title);
    const startSec = Math.max(0, effectivePlayback.startSec ?? 0);
    const nextYt: CustomYoutubeInput = {
      videoId: parsedId,
      title,
      startSec,
    };
    const nextPlayback: MusicPlaybackSettings = {
      ...effectivePlayback,
      startSec,
      loopMode: effectivePlayback.loopMode ?? (isOst ? "bgm" : "loop"),
    };
    setDraftTimeEdits(null);
    onSaveCustomAudio(null);
    onSelectTrack("yt-custom", nextYt, nextPlayback);
    startMusicTrack("yt-custom", null, nextYt, nextPlayback);
    void runSmartBgmAnalysis("yt-custom", nextYt, nextPlayback, false);
  };

  const handleVolumeChange = (nextPct: number) => {
    setMasterVolume(nextPct / 100);
    syncMusicVolume();
  };

  const handleToggleSoundCheck = () => {
    setSoundCheckEnabled(!soundCheckEnabled);
    syncMusicVolume();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadError(null);
    if (file.size > 6 * 1024 * 1024) {
      setUploadError("Please choose an audio clip under 6 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl.startsWith("data:audio/")) {
        setUploadError("Unsupported audio format. Try MP3, WAV, or M4A.");
        return;
      }

      const probe = new Audio(dataUrl);
      probe.addEventListener("loadedmetadata", () => {
        const total = Number.isFinite(probe.duration) ? probe.duration : 30;
        const maxStart = Math.max(0, Math.floor(total - 15));
        setCustomMaxStart(maxStart);
        const snippet: CustomAudioSnippet = {
          name: file.name,
          dataUrl,
          startSec: 0,
          durationSec: Math.min(15, Math.max(3, Math.floor(total))),
        };
        onSaveCustomAudio(snippet);
        startMusicTrack(selectedTrackId, snippet);
      });
      probe.addEventListener("error", () => {
        const fallbackSnippet: CustomAudioSnippet = {
          name: file.name,
          dataUrl,
          startSec: 0,
          durationSec: 15,
        };
        onSaveCustomAudio(fallbackSnippet);
        startMusicTrack(selectedTrackId, fallbackSnippet);
      });
    };
    reader.readAsDataURL(file);
  };

  const applyTimeFields = (
    nextStartRaw?: string,
    nextEndRaw?: string,
    nextLoopRaw?: string,
  ) => {
    const startVal = parseTimeInput(nextStartRaw ?? startText) ?? 0;
    const endParsed = parseTimeInput(nextEndRaw ?? endText);
    const endVal = endParsed !== undefined && endParsed > startVal + 1 ? endParsed : undefined;
    const loopParsed = parseTimeInput(nextLoopRaw ?? loopReturnText);
    const loopVal = loopParsed !== undefined ? loopParsed : startVal;

    const nextPlayback: MusicPlaybackSettings = {
      ...(startVal > 0 ? { startSec: startVal } : {}),
      ...(endVal !== undefined ? { endSec: endVal } : {}),
      loopMode: effectivePlayback.loopMode,
      ...(effectivePlayback.loopMode === "bgm" ? { loopStartSec: loopVal } : {}),
    };
    const nextYt =
      selectedTrackId === "yt-custom" && customYoutube
        ? { ...customYoutube, startSec: startVal }
        : customYoutube;
    setDraftTimeEdits(null);
    onSelectTrack(selectedTrackId, nextYt, nextPlayback);
    if (musicState.isPlaying && !musicState.isCustomAudio && musicState.trackId === selectedTrackId) {
      startMusicTrack(selectedTrackId, null, nextYt, nextPlayback);
    }
  };

  const isSelectedTrackAudio =
    !customAudio &&
    activeDefinition.source !== "none" &&
    (selectedTrackId !== "yt-custom" || Boolean(customYoutube?.videoId));

  const selectedPlaying =
    musicState.isPlaying &&
    !musicState.isCustomAudio &&
    musicState.trackId === selectedTrackId;

  const knownDur =
    (selectedPlaying && musicState.durationSec > 0 ? musicState.durationSec : 0) ||
    (selectedTrackId === "yt-custom"
      ? customYoutube?.durationSec ?? 0
      : activeDefinition.durationSec ?? 0) ||
    180;
  const playheadSec = selectedPlaying
    ? Math.min(knownDur, musicState.currentTimeSec)
    : effectivePlayback.startSec ?? 0;

  const startPct = Math.min(98, ((effectivePlayback.startSec ?? 0) / knownDur) * 100);
  const endPct =
    typeof effectivePlayback.endSec === "number"
      ? Math.min(100, (effectivePlayback.endSec / knownDur) * 100)
      : 100;
  const loopPct = Math.min(
    98,
    ((effectivePlayback.loopStartSec ?? effectivePlayback.startSec ?? 0) / knownDur) * 100,
  );
  const playheadPct = Math.min(100, (playheadSec / knownDur) * 100);

  const selectedTitle =
    selectedTrackId === "yt-custom" && customYoutube?.title
      ? customYoutube.title
      : activeDefinition.title;
  const selectedArt = getTrackArtworkUrl(activeDefinition, customYoutube);

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-2.5 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Soundtrack Library"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-white/25 bg-[#fbfbfa]/95 shadow-[0_28px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl dark:border-white/15 dark:bg-[#161618]/95"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-black/8 px-3.5 py-2.5 sm:px-5 sm:py-3.5 dark:border-white/10">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FA2D48] to-[#D6002F] text-white shadow-sm">
              <Music2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[14.5px] font-semibold tracking-tight text-neutral-900 sm:text-[16px] dark:text-neutral-100">
                Soundtrack Library
              </h2>
              <p className="hidden text-[11.5px] text-neutral-500 sm:block dark:text-neutral-400">
                Curated waltzes, lo-fi, classical &amp; seamless BGM loops
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              data-music-off-btn="true"
              aria-pressed={isMusicOff}
              onClick={() => {
                stopMusic();
                onSaveCustomAudio(null);
                setDraftTimeEdits(null);
                onSelectTrack("none");
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-[12px] ${
                isMusicOff
                  ? "bg-neutral-900 text-white shadow-xs dark:bg-white dark:text-neutral-900"
                  : "border border-black/12 bg-white/80 text-neutral-700 hover:bg-black/6 dark:border-white/15 dark:bg-white/8 dark:text-neutral-200 dark:hover:bg-white/14"
              }`}
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span className="sm:hidden">{isMusicOff ? "Off" : "Mute"}</span>
              <span className="hidden sm:inline">{isMusicOff ? "Music Off" : "No Music"}</span>
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="rounded-full bg-black/6 px-3 py-1 text-[11.5px] font-semibold text-neutral-800 transition hover:bg-black/12 sm:px-3.5 sm:py-1.5 sm:text-[12px] dark:bg-white/12 dark:text-neutral-100 dark:hover:bg-white/18"
            >
              Done
            </button>
          </div>
        </div>

        {/* Shared Volume + Sound Check + Hover/Tap Info Popover (collapsible on compact phones) */}
        {showFullAudioControls && (
          <div className="relative shrink-0 border-b border-black/6 bg-black/[0.02] px-4 py-2 sm:px-5 sm:py-2.5 dark:border-white/8 dark:bg-white/[0.02]">
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex min-w-[160px] flex-1 items-center gap-2.5">
                <span className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
                  Volume
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volumePct}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label="Master sound and SFX volume"
                  className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[#FA2D48]"
                />
                <span className="w-8 shrink-0 text-right text-[11px] font-semibold tabular-nums text-neutral-500">
                  {volumePct}%
                </span>
              </div>

              <div className="relative flex items-center gap-1.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundCheckEnabled}
                  data-sound-check-toggle="true"
                  onClick={handleToggleSoundCheck}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    soundCheckEnabled
                      ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-300"
                      : "border-black/10 bg-black/5 text-neutral-500 dark:border-white/15 dark:bg-white/10"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Sound Check</span>
                  <span className="text-[10px] uppercase">
                    {soundCheckEnabled ? "On" : "Off"}
                  </span>
                </button>

                <button
                  type="button"
                  data-sound-check-info="true"
                  aria-label="What is Sound Check?"
                  aria-expanded={soundCheckInfoOpen}
                  onMouseEnter={() => setSoundCheckInfoOpen(true)}
                  onMouseLeave={() => setSoundCheckInfoOpen(false)}
                  onClick={() => setSoundCheckInfoOpen((v) => !v)}
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-black/10 bg-white/80 text-neutral-500 transition hover:bg-white hover:text-neutral-900 dark:border-white/15 dark:bg-white/10 dark:text-neutral-300"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>

                {soundCheckInfoOpen && (
                  <div
                    data-sound-check-popover="true"
                    className="absolute right-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-32px)] rounded-2xl border border-black/10 bg-white/95 p-3 text-[11.5px] leading-relaxed text-neutral-700 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-neutral-800/95 dark:text-neutral-200"
                  >
                    <p className="font-semibold text-neutral-900 dark:text-white">
                      Sound Check
                    </p>
                    <p className="mt-1 text-neutral-600 dark:text-neutral-300">
                      Automatically balances playback loudness across tracks so quieter and
                      louder songs play at the same comfortable volume without sudden jumps.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Apple Segmented Tab Control */}
        <div className="shrink-0 border-b border-black/6 px-3.5 py-1.5 sm:px-5 sm:py-2.5 dark:border-white/8">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/6 p-1 dark:bg-white/10">
            {[
              { id: "library" as const, label: "Library" },
              { id: "youtube" as const, label: "YouTube Search" },
              { id: "upload" as const, label: "My Audio" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-music-tab={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg py-1 text-[11.5px] font-semibold transition sm:py-1.5 sm:text-[12px] ${
                  activeTab === tab.id
                    ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                    : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-300"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3.5 py-2.5 sm:space-y-4 sm:px-5 sm:py-3.5">
          {activeTab === "library" && (
            <>
              {isMusicOff && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-black/10 bg-black/[0.035] px-3 py-2 text-[11.5px] text-neutral-600 dark:border-white/12 dark:bg-white/[0.05] dark:text-neutral-300">
                  <span>Background music is turned off for this card. Pick any track below to enable it.</span>
                </div>
              )}

              {/* Shelf Pills + Search */}
              <div className="space-y-2">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-neutral-400" />
                  <input
                    type="search"
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                    placeholder="Search Ghibli, Debussy, Peanuts, Undertale, chill lofi…"
                    className="w-full rounded-xl border border-black/10 bg-white py-1.5 pl-8 pr-3 text-[16px] text-neutral-900 placeholder:text-neutral-400 focus:border-[#FA2D48] focus:outline-none sm:py-2 sm:text-[12.5px] dark:border-white/15 dark:bg-white/8 dark:text-white"
                  />
                </div>

                <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                  {LIBRARY_SHELVES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      data-library-shelf={s.id}
                      onClick={() => setShelf(s.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:px-3 ${
                        shelf === s.id && !librarySearch.trim()
                          ? "bg-[#FA2D48] text-white shadow-xs"
                          : "bg-black/6 text-neutral-700 hover:bg-black/10 dark:bg-white/10 dark:text-neutral-200 dark:hover:bg-white/15"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {shelf === "suggested" && !librarySearch.trim() ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-[12px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                        Picked For Your Card
                      </h3>
                      <p className="text-[11.5px] text-neutral-600 dark:text-neutral-300">
                        {themeSuggestions.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShelf("all")}
                      className="text-[11.5px] font-semibold text-[#FA2D48] transition hover:underline"
                    >
                      Browse all →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {filteredTracks.map((track) => {
                      const isSelected = !customAudio && selectedTrackId === track.id;
                      const isPlaying =
                        musicState.isPlaying &&
                        !musicState.isCustomAudio &&
                        musicState.trackId === track.id;
                      const art = getTrackArtworkUrl(track);
                      return (
                        <div
                          key={`sug-${track.id}`}
                          data-music-track={track.id}
                          className={`group flex items-center justify-between gap-2.5 rounded-2xl border p-2.5 transition ${
                            isSelected
                              ? "border-[#FA2D48]/45 bg-[#FA2D48]/[0.06] dark:border-[#FA2D48]/50 dark:bg-[#FA2D48]/[0.12]"
                              : "border-black/8 bg-white/80 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleTogglePlayTrack(track, true)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            aria-label={`Select and play ${track.title}`}
                          >
                            <TrackArtwork
                              artworkUrl={art}
                              gradient={track.coverGradient}
                              title={track.title}
                              playing={isPlaying}
                              sizeClass="h-12 w-12 rounded-xl"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[12.5px] font-semibold text-neutral-900 dark:text-neutral-100">
                                {track.title.split(" — ")[0]}
                              </p>
                              <p className="truncate text-[10.5px] text-neutral-500 dark:text-neutral-400">
                                {track.vibeTag}
                                {track.isGameOst ? " · Smart BGM" : ""}
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleTogglePlayTrack(track, true)}
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                              isSelected
                                ? "bg-[#FA2D48] text-white shadow-xs"
                                : "bg-black/6 text-neutral-800 hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100 dark:hover:bg-white/20"
                            }`}
                          >
                            {isSelected ? (
                              <span className="inline-flex items-center gap-1">
                                <Check className="h-3 w-3" />
                                Picked
                              </span>
                            ) : (
                              "Use"
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {filteredTracks.map((track) => {
                    const isSelected = !customAudio && selectedTrackId === track.id;
                    const isPlaying =
                      musicState.isPlaying &&
                      !musicState.isCustomAudio &&
                      musicState.trackId === track.id;
                    const art = getTrackArtworkUrl(track);
                    return (
                      <div
                        key={track.id}
                        data-music-track={track.id}
                        className={`group flex items-center justify-between gap-3 rounded-2xl border px-3 py-2 transition ${
                          isSelected
                            ? "border-[#FA2D48]/45 bg-[#FA2D48]/[0.06] dark:border-[#FA2D48]/50 dark:bg-[#FA2D48]/[0.12]"
                            : "border-black/8 bg-white/80 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleTogglePlayTrack(track, true)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          aria-label={`Select and play ${track.title}`}
                        >
                          <TrackArtwork
                            artworkUrl={art}
                            gradient={track.coverGradient}
                            title={track.title}
                            playing={isPlaying}
                            sizeClass="h-11 w-11 rounded-xl"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[13px] font-semibold text-neutral-900 dark:text-neutral-100">
                                {track.title}
                              </span>
                              {isPlaying && (
                                <span className="shrink-0 rounded-full bg-[#FA2D48] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                                  Playing
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                              <span className="truncate">{track.subtitle}</span>
                              {track.isGameOst && (
                                <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-700 dark:text-amber-300">
                                  Smart BGM
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleTogglePlayTrack(track, true)}
                          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                            isSelected
                              ? "bg-[#FA2D48] text-white shadow-xs"
                              : "bg-black/6 text-neutral-800 hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100 dark:hover:bg-white/20"
                          }`}
                        >
                          {isSelected ? "Selected" : "Use"}
                        </button>
                      </div>
                    );
                  })}
                  {filteredTracks.length === 0 && (
                    <p className="py-6 text-center text-[12px] text-neutral-500 dark:text-neutral-400">
                      No matching tracks in your library. Try the YouTube Search tab!
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {activeTab === "youtube" && (
            <div className="space-y-3.5">
              {/* Direct YouTube Search */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleYoutubeSearch();
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="search"
                    value={ytQuery}
                    onChange={(e) => setYtQuery(e.target.value)}
                    placeholder="Search any song, OST, anime piano, lo-fi…"
                    aria-label="Search YouTube music"
                    className="w-full rounded-xl border border-black/10 bg-white py-2 pl-8 pr-3 text-[16px] text-neutral-900 placeholder:text-neutral-400 focus:border-[#FA2D48] focus:outline-none sm:text-[12.5px] dark:border-white/15 dark:bg-white/8 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={ytLoading}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#FA2D48] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
                >
                  {ytLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{ytLoading ? "Searching" : "Search"}</span>
                </button>
              </form>

              {/* Quick Inspiration Chips */}
              <div className="flex flex-wrap gap-1.5">
                {YT_SEARCH_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleYoutubeSearch(prompt)}
                    className="rounded-full border border-black/10 bg-black/[0.04] px-2.5 py-1 text-[10.5px] font-medium text-neutral-700 transition hover:bg-black/8 dark:border-white/15 dark:bg-white/8 dark:text-neutral-200 dark:hover:bg-white/14"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {ytSearchError && (
                <p role="alert" className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400">
                  {ytSearchError}
                </p>
              )}

              {ytResults.length > 0 && (
                <div className="space-y-1.5">
                  {ytResults.map((item) => {
                    const isPicked =
                      !customAudio &&
                      selectedTrackId === "yt-custom" &&
                      customYoutube?.videoId === item.videoId;
                    const isPlaying =
                      isPicked &&
                      musicState.isPlaying &&
                      !musicState.isCustomAudio;
                    const looksOst = looksLikeGameOstTitle(item.title);
                    return (
                      <div
                        key={item.videoId}
                        data-yt-result={item.videoId}
                        className={`group flex items-center justify-between gap-2.5 rounded-2xl border p-2 transition ${
                          isPicked
                            ? "border-[#FA2D48]/50 bg-[#FA2D48]/[0.06] dark:bg-[#FA2D48]/[0.12]"
                            : "border-black/8 bg-white/80 hover:bg-white dark:border-white/10 dark:bg-white/[0.04]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (isPlaying) {
                              stopMusic();
                            } else {
                              handlePickSearchResult(item);
                            }
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-xl border border-black/10 bg-black">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.thumbnail}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                            {item.duration && (
                              <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 py-0.5 text-[9px] font-semibold tabular-nums text-white">
                                {item.duration}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-semibold text-neutral-900 dark:text-neutral-100">
                              {item.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-neutral-500 dark:text-neutral-400">
                              <span className="truncate">{item.channel}</span>
                              {looksOst && (
                                <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                                  Auto Smart BGM
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePickSearchResult(item)}
                          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                            isPicked
                              ? "bg-[#FA2D48] text-white"
                              : "bg-black/6 text-neutral-800 hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100"
                          }`}
                        >
                          {isPicked ? "Selected" : "Use"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Or Paste Direct Link */}
              <div className="rounded-2xl border border-black/10 bg-black/[0.025] p-3.5 dark:border-white/12 dark:bg-white/[0.04]">
                <p className="mb-2 text-[11.5px] font-semibold text-neutral-800 dark:text-neutral-100">
                  Or paste any YouTube link
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={ytUrlInput}
                    onChange={(e) => setYtUrlInput(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="rounded-xl border border-black/10 bg-white px-3 py-1.5 text-[16px] text-neutral-900 focus:border-[#FA2D48] focus:outline-none sm:text-[12px] dark:border-white/15 dark:bg-neutral-900 dark:text-white"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ytTitleInput}
                      onChange={(e) => setYtTitleInput(e.target.value)}
                      placeholder="Display label (optional)"
                      className="flex-1 rounded-xl border border-black/10 bg-white px-3 py-1.5 text-[16px] text-neutral-900 focus:border-[#FA2D48] focus:outline-none sm:text-[12px] dark:border-white/15 dark:bg-neutral-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCustomYoutubeUrl}
                      className="shrink-0 rounded-xl bg-neutral-900 px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
                    >
                      Load
                    </button>
                  </div>
                </div>
                {ytUrlError && (
                  <p role="alert" className="mt-1.5 text-[11px] font-medium text-rose-600">
                    {ytUrlError}
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === "upload" && (
            <div className="rounded-2xl border border-dashed border-black/15 bg-black/[0.02] p-4 dark:border-white/15 dark:bg-white/[0.03]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Upload className="h-4 w-4 text-[#FA2D48]" />
                  <div>
                    <p className="text-[12.5px] font-semibold text-neutral-800 dark:text-neutral-100">
                      Local 15-Second Audio Snippet
                    </p>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Upload an MP3 / M4A / WAV stored on this device.
                    </p>
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="shrink-0 rounded-full bg-[#FA2D48] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#e11d48]"
                >
                  {customAudio ? "Replace File" : "Upload Audio"}
                </button>
              </div>

              {uploadError && (
                <p role="alert" className="mt-2 text-[11px] font-medium text-red-600 dark:text-red-400">
                  {uploadError}
                </p>
              )}

              {customAudio && (
                <div className="mt-3 space-y-2.5 rounded-xl border border-black/8 bg-white/80 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] font-semibold text-neutral-800 dark:text-neutral-100">
                      ♪ {customAudio.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-[#FA2D48]/12 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#FA2D48]">
                      {formatSec(customAudio.startSec)} –{" "}
                      {formatSec(customAudio.startSec + customAudio.durationSec)}
                    </span>
                  </div>

                  <div>
                    <label className="mb-1 flex justify-between text-[11px] text-neutral-500">
                      <span>Snippet Start Position</span>
                      <span className="tabular-nums">{formatSec(customAudio.startSec)}</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, customMaxStart)}
                      value={customAudio.startSec}
                      onChange={(e) => {
                        onSaveCustomAudio({
                          ...customAudio,
                          startSec: Number(e.target.value),
                        });
                      }}
                      className="h-1.5 w-full cursor-pointer accent-[#FA2D48]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (musicState.isPlaying && musicState.isCustomAudio) {
                          stopMusic();
                        } else {
                          startMusicTrack(selectedTrackId, customAudio);
                        }
                      }}
                      className="rounded-full bg-black/8 px-3 py-1 text-[11px] font-semibold text-neutral-800 hover:bg-black/14 dark:bg-white/12 dark:text-neutral-100"
                    >
                      {musicState.isPlaying && musicState.isCustomAudio
                        ? "Stop Clip"
                        : "Preview Clip"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopMusic();
                        onSaveCustomAudio(null);
                      }}
                      className="rounded-full px-3 py-1 text-[11px] font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Now Playing + Expandable Audio & Loop Studio */}
        {isSelectedTrackAudio && (
          <div
            data-playback-studio="true"
            className="shrink-0 border-t border-black/10 bg-white/95 px-3.5 py-2 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] sm:px-5 sm:py-3 dark:border-white/12 dark:bg-[#1f1f23]/95"
          >
            {/* Track + Live Playhead + Mobile Audio/Loop Toggle */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTogglePlayTrack(activeDefinition, false)}
                  aria-label={selectedPlaying ? "Pause soundtrack" : "Play soundtrack"}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FA2D48] text-white shadow-sm transition hover:bg-[#e11d48]"
                >
                  {selectedPlaying ? (
                    <Pause className="h-3.5 w-3.5 fill-white" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-white" />
                  )}
                </button>
                {selectedArt && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedArt}
                    alt=""
                    className="hidden h-8 w-8 shrink-0 rounded-lg object-cover sm:block"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
                    {selectedTitle}
                  </p>
                  <p className="font-mono text-[10px] tabular-nums text-neutral-500 dark:text-neutral-400">
                    {formatSec(playheadSec)} / {formatSec(knownDur)}
                  </p>
                </div>
              </div>

              {vp.isCompactWidth && (
                <button
                  type="button"
                  data-mobile-audio-controls-toggle="true"
                  aria-expanded={mobileControlsOpen}
                  onClick={() => setMobileControlsOpen((o) => !o)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    mobileControlsOpen
                      ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                      : "bg-black/6 text-neutral-700 hover:bg-black/12 dark:bg-white/10 dark:text-neutral-200"
                  }`}
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  <span>{mobileControlsOpen ? "Hide" : "Audio & Loop"}</span>
                </button>
              )}

              {/* Loop Mode Segmented Pill (inline on sm+) */}
              <div
                role="group"
                aria-label="Loop mode"
                className="hidden rounded-full bg-black/6 p-0.5 text-[10.5px] font-semibold sm:inline-flex dark:bg-white/10"
              >
                {(
                  [
                    { id: "bgm" as const, label: "Smart BGM", icon: Sparkles },
                    { id: "loop" as const, label: "Loop", icon: Repeat },
                    { id: "once" as const, label: "Play Once", icon: Square },
                  ] satisfies Array<{ id: MusicLoopMode; label: string; icon: React.ElementType }>
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = effectivePlayback.loopMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      data-loop-mode={mode.id}
                      aria-pressed={active}
                      onClick={() => {
                        const fallbackEnd =
                          mode.id === "bgm" &&
                          effectivePlayback.endSec === undefined &&
                          knownDur > 10
                            ? Math.max(
                                (effectivePlayback.startSec ?? 0) + 4,
                                knownDur - Math.min(4, Math.max(2, Math.round(knownDur * 0.018))),
                              )
                            : effectivePlayback.endSec;
                        const next: MusicPlaybackSettings = {
                          ...effectivePlayback,
                          ...(fallbackEnd !== undefined ? { endSec: fallbackEnd } : {}),
                          loopMode: mode.id,
                          ...(mode.id === "bgm" && effectivePlayback.loopStartSec === undefined
                            ? { loopStartSec: effectivePlayback.startSec ?? 3 }
                            : {}),
                        };
                        setDraftTimeEdits(null);
                        updateActivePlayback(next, true);
                        if (mode.id === "bgm") {
                          void runSmartBgmAnalysis(selectedTrackId, customYoutube, next, true);
                        } else {
                          setBgmAnalysisStatus(null);
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition ${
                        active
                          ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                          : "text-neutral-600 dark:text-neutral-300"
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {showFullAudioControls && (
              <>
                {/* Loop Mode Segmented Pill (shown when expanded on compact mobile) */}
                {vp.isCompactWidth && (
                  <div
                    role="group"
                    aria-label="Loop mode"
                    className="mt-2 inline-flex rounded-full bg-black/6 p-0.5 text-[10.5px] font-semibold dark:bg-white/10"
                  >
                    {(
                      [
                        { id: "bgm" as const, label: "Smart BGM", icon: Sparkles },
                        { id: "loop" as const, label: "Loop", icon: Repeat },
                        { id: "once" as const, label: "Play Once", icon: Square },
                      ] satisfies Array<{ id: MusicLoopMode; label: string; icon: React.ElementType }>
                    ).map((mode) => {
                      const Icon = mode.icon;
                      const active = effectivePlayback.loopMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          data-loop-mode={mode.id}
                          aria-pressed={active}
                          onClick={() => {
                            const fallbackEnd =
                              mode.id === "bgm" &&
                              effectivePlayback.endSec === undefined &&
                              knownDur > 10
                                ? Math.max(
                                    (effectivePlayback.startSec ?? 0) + 4,
                                    knownDur - Math.min(4, Math.max(2, Math.round(knownDur * 0.018))),
                                  )
                                : effectivePlayback.endSec;
                            const next: MusicPlaybackSettings = {
                              ...effectivePlayback,
                              ...(fallbackEnd !== undefined ? { endSec: fallbackEnd } : {}),
                              loopMode: mode.id,
                              ...(mode.id === "bgm" && effectivePlayback.loopStartSec === undefined
                                ? { loopStartSec: effectivePlayback.startSec ?? 3 }
                                : {}),
                            };
                            setDraftTimeEdits(null);
                            updateActivePlayback(next, true);
                            if (mode.id === "bgm") {
                              void runSmartBgmAnalysis(selectedTrackId, customYoutube, next, true);
                            } else {
                              setBgmAnalysisStatus(null);
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 transition ${
                            active
                              ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                              : "text-neutral-600 dark:text-neutral-300"
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Interactive Timeline Scrubber showing Start -> End & Smart Loop Marker */}
                <div
                  ref={scrubberRef}
                  onPointerDown={(e) => {
                    const rect = scrubberRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    const target = Math.floor(ratio * knownDur);
                    if (selectedPlaying) {
                      seekMusicTo(target);
                    } else {
                      const next = { ...effectivePlayback, startSec: target };
                      setDraftTimeEdits(null);
                      updateActivePlayback(next, false);
                      startMusicTrack(selectedTrackId, null, customYoutube, next);
                    }
                  }}
                  title="Click timeline to scrub & preview"
                  className="relative my-2.5 h-2.5 w-full cursor-pointer rounded-full bg-black/10 dark:bg-white/12"
                >
                  {/* Active Start -> End Clip Region */}
                  <div
                    className="pointer-events-none absolute inset-y-0 rounded-full bg-[#FA2D48]/30"
                    style={{
                      left: `${startPct}%`,
                      width: `${Math.max(2, endPct - startPct)}%`,
                    }}
                  />
                  {/* Smart BGM Loop Return Marker */}
                  {effectivePlayback.loopMode === "bgm" && (
                    <div
                      className="pointer-events-none absolute top-1/2 h-3.5 w-1 -translate-y-1/2 rounded-full bg-amber-500 shadow"
                      style={{ left: `${loopPct}%` }}
                      title={`Smart loop returns to ${loopReturnText}`}
                    />
                  )}
                  {/* Current Playhead */}
                  <div
                    className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#FA2D48] shadow"
                    style={{ left: `${playheadPct}%` }}
                  />
                </div>

                {/* Start / End / Smart Loop Return Timestamp Inputs + 1-Tap "Here" Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1 rounded-xl border border-black/10 bg-black/[0.03] px-2 py-1 dark:border-white/12 dark:bg-white/6">
                      <span className="font-medium text-neutral-500">Start</span>
                      <input
                        type="text"
                        aria-label="Start time"
                        value={startText}
                        onChange={(e) =>
                          setDraftTimeEdits({
                            trackKey: currentTrackKey,
                            start: e.target.value,
                            end: endText,
                            loopReturn: loopReturnText,
                          })
                        }
                        onBlur={() => applyTimeFields()}
                        onKeyDown={(e) => e.key === "Enter" && applyTimeFields()}
                        className="w-14 bg-transparent text-center font-mono text-[16px] font-semibold text-neutral-900 focus:outline-none sm:w-11 sm:text-[11px] dark:text-white"
                      />
                      {selectedPlaying && (
                        <button
                          type="button"
                          onClick={() => applyTimeFields(formatSec(playheadSec), endText, loopReturnText)}
                          className="rounded-md bg-black/8 px-1.5 py-0.5 text-[9.5px] font-semibold text-neutral-700 hover:bg-black/15 dark:bg-white/12 dark:text-neutral-200"
                        >
                          Here
                        </button>
                      )}
                    </div>

                    <div className="inline-flex items-center gap-1 rounded-xl border border-black/10 bg-black/[0.03] px-2 py-1 dark:border-white/12 dark:bg-white/6">
                      <span className="font-medium text-neutral-500">End</span>
                      <input
                        type="text"
                        aria-label="End time"
                        placeholder="Full"
                        value={endText}
                        onChange={(e) =>
                          setDraftTimeEdits({
                            trackKey: currentTrackKey,
                            start: startText,
                            end: e.target.value,
                            loopReturn: loopReturnText,
                          })
                        }
                        onBlur={() => applyTimeFields()}
                        onKeyDown={(e) => e.key === "Enter" && applyTimeFields()}
                        className="w-14 bg-transparent text-center font-mono text-[16px] font-semibold text-neutral-900 placeholder:text-neutral-400 focus:outline-none sm:w-11 sm:text-[11px] dark:text-white"
                      />
                      {selectedPlaying && (
                        <button
                          type="button"
                          onClick={() => applyTimeFields(startText, formatSec(playheadSec), loopReturnText)}
                          className="rounded-md bg-black/8 px-1.5 py-0.5 text-[9.5px] font-semibold text-neutral-700 hover:bg-black/15 dark:bg-white/12 dark:text-neutral-200"
                        >
                          Here
                        </button>
                      )}
                      {endText && (
                        <button
                          type="button"
                          onClick={() => applyTimeFields(startText, "", loopReturnText)}
                          className="rounded-md px-1 text-[9.5px] text-neutral-400 hover:text-neutral-700"
                          title="Use full track"
                        >
                          Full
                        </button>
                      )}
                    </div>

                    {effectivePlayback.loopMode === "bgm" && (
                      <div className="inline-flex items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/8 px-2 py-1 dark:border-amber-400/30 dark:bg-amber-400/12">
                        <span className="font-medium text-amber-800 dark:text-amber-300">
                          Loop Back
                        </span>
                        <input
                          type="text"
                          aria-label="Smart BGM loop return time"
                          value={loopReturnText}
                          onChange={(e) =>
                            setDraftTimeEdits({
                              trackKey: currentTrackKey,
                              start: startText,
                              end: endText,
                              loopReturn: e.target.value,
                            })
                          }
                          onBlur={() => applyTimeFields()}
                          onKeyDown={(e) => e.key === "Enter" && applyTimeFields()}
                          className="w-14 bg-transparent text-center font-mono text-[16px] font-semibold text-amber-900 focus:outline-none sm:w-11 sm:text-[11px] dark:text-amber-200"
                        />
                        {selectedPlaying && (
                          <button
                            type="button"
                            onClick={() => applyTimeFields(startText, endText, formatSec(playheadSec))}
                            className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-900 hover:bg-amber-500/30 dark:text-amber-200"
                          >
                            Here
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <span className="text-[10.5px] text-neutral-500 dark:text-neutral-400">
                    {effectivePlayback.loopMode === "bgm"
                      ? bgmAnalysisStatus?.trackKey === currentTrackKey && bgmAnalysisStatus.loading
                        ? "Analyzing track structure for Smart BGM…"
                        : bgmAnalysisStatus?.trackKey === currentTrackKey && bgmAnalysisStatus.reason
                          ? `Smart BGM · ${bgmAnalysisStatus.reason}`
                          : "Plays intro once, trims silence & loops smoothly like game BGM."
                      : effectivePlayback.loopMode === "loop"
                        ? "Repeats cleanly between Start and End."
                        : "Plays through once and gently fades out."}
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
