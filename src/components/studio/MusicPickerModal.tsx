"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { Info, Music2, Sparkles, VolumeX } from "lucide-react";
import type { CustomAudioSnippet } from "@/lib/customOverrides";
import {
  type CustomYoutubeInput,
  getDefaultPlaybackForTrack,
  getMusicTrackById,
  getSuggestedTracksForTheme,
  getTrackArtworkUrl,
  type LibraryShelfId,
  looksLikeGameOstTitle,
  MUSIC_TRACKS,
  type MusicLoopMode,
  type MusicPlaybackSettings,
  type MusicTrackDefinition,
  type MusicTrackId,
  parseDurationLabelToSec,
  parseYoutubeVideoId,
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
import {
  type DraftTimeEdits,
  formatSec,
  GAME_OST_CATEGORIES,
  JAZZ_HOLIDAY_CATEGORIES,
  parseTimeInput,
  type YouTubeSearchResultItem,
} from "./music/musicPickerHelpers";
import { MusicLibraryTab } from "./music/MusicLibraryTab";
import { MusicYouTubeTab } from "./music/MusicYouTubeTab";
import { MusicUploadTab } from "./music/MusicUploadTab";
import { MusicNowPlayingBar } from "./music/MusicNowPlayingBar";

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

  const [draftTimeEdits, setDraftTimeEdits] = useState<DraftTimeEdits | null>(null);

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

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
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
            <MusicLibraryTab
              isMusicOff={isMusicOff}
              hasCustomAudio={Boolean(customAudio)}
              selectedTrackId={selectedTrackId}
              playingTrackId={musicState.trackId}
              isPlaying={musicState.isPlaying}
              isPlayingCustomAudio={musicState.isCustomAudio}
              librarySearch={librarySearch}
              onChangeLibrarySearch={setLibrarySearch}
              shelf={shelf}
              onChangeShelf={setShelf}
              suggestionReason={themeSuggestions.reason}
              filteredTracks={filteredTracks}
              onTogglePlayTrack={handleTogglePlayTrack}
            />
          )}

          {activeTab === "youtube" && (
            <MusicYouTubeTab
              ytQuery={ytQuery}
              onChangeYtQuery={setYtQuery}
              ytLoading={ytLoading}
              ytSearchError={ytSearchError}
              ytResults={ytResults}
              ytUrlInput={ytUrlInput}
              onChangeYtUrlInput={setYtUrlInput}
              ytTitleInput={ytTitleInput}
              onChangeYtTitleInput={setYtTitleInput}
              ytUrlError={ytUrlError}
              hasCustomAudio={Boolean(customAudio)}
              selectedTrackId={selectedTrackId}
              customYoutube={customYoutube}
              isPlaying={musicState.isPlaying}
              isPlayingCustomAudio={musicState.isCustomAudio}
              onSearch={(prompt) => {
                void handleYoutubeSearch(prompt);
              }}
              onPickResult={handlePickSearchResult}
              onApplyCustomUrl={handleApplyCustomYoutubeUrl}
            />
          )}

          {activeTab === "upload" && (
            <MusicUploadTab
              fileInputRef={fileInputRef}
              customAudio={customAudio}
              customMaxStart={customMaxStart}
              uploadError={uploadError}
              selectedTrackId={selectedTrackId}
              isPlaying={musicState.isPlaying}
              isPlayingCustomAudio={musicState.isCustomAudio}
              onFileChange={handleFileChange}
              onSaveCustomAudio={onSaveCustomAudio}
            />
          )}
        </div>

        {/* Sticky Now Playing + Expandable Audio & Loop Studio */}
        {isSelectedTrackAudio && (
          <MusicNowPlayingBar
            activeDefinition={activeDefinition}
            selectedTrackId={selectedTrackId}
            customYoutube={customYoutube}
            selectedTitle={selectedTitle}
            selectedArt={selectedArt}
            selectedPlaying={selectedPlaying}
            playheadSec={playheadSec}
            knownDur={knownDur}
            startPct={startPct}
            endPct={endPct}
            loopPct={loopPct}
            playheadPct={playheadPct}
            effectivePlayback={effectivePlayback}
            currentTrackKey={currentTrackKey}
            startText={startText}
            endText={endText}
            loopReturnText={loopReturnText}
            bgmAnalysisStatus={bgmAnalysisStatus}
            isCompactWidth={vp.isCompactWidth}
            mobileControlsOpen={mobileControlsOpen}
            onToggleMobileControls={() => setMobileControlsOpen((o) => !o)}
            showFullAudioControls={showFullAudioControls}
            onTogglePlay={() => handleTogglePlayTrack(activeDefinition, false)}
            onSelectLoopMode={(mode: MusicLoopMode) => {
              const fallbackEnd =
                mode === "bgm" &&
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
                loopMode: mode,
                ...(mode === "bgm" && effectivePlayback.loopStartSec === undefined
                  ? { loopStartSec: effectivePlayback.startSec ?? 3 }
                  : {}),
              };
              setDraftTimeEdits(null);
              updateActivePlayback(next, true);
              if (mode === "bgm") {
                void runSmartBgmAnalysis(selectedTrackId, customYoutube, next, true);
              } else {
                setBgmAnalysisStatus(null);
              }
            }}
            onScrubStart={(next) => updateActivePlayback(next, false)}
            onChangeDraftTimeEdits={setDraftTimeEdits}
            onApplyTimeFields={applyTimeFields}
          />
        )}
      </div>
    </div>
  );
}
