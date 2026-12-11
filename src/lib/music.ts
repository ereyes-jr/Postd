import { useSyncExternalStore } from "react";
import {
  analyzeAudioUrlSoundCheckGain,
  dbToLinearGain,
  getAudioContext,
  getMasterVolume,
  getSoundCheckEnabled,
  perceptualVolumeGain,
} from "@/lib/sound";

export type MusicCategory =
  | "lofi-ghibli"
  | "classical"
  | "peanuts"
  | "undertale"
  | "minecraft"
  | "stardew"
  | "celeste"
  | "nintendo";

export type LibraryShelfId =
  | "suggested"
  | "lofi-ghibli"
  | "classical"
  | "jazz-holiday"
  | "game-ost"
  | "all";

export interface LibraryShelfInfo {
  id: LibraryShelfId;
  label: string;
}

export const LIBRARY_SHELVES: LibraryShelfInfo[] = [
  { id: "suggested", label: "Suggested" },
  { id: "lofi-ghibli", label: "Ghibli & Lo-Fi" },
  { id: "classical", label: "Piano & Classical" },
  { id: "jazz-holiday", label: "Jazz & Holiday" },
  { id: "game-ost", label: "Video Game OST" },
  { id: "all", label: "All Tracks" },
];

export interface MusicCategoryInfo {
  id: MusicCategory;
  label: string;
  description: string;
}

export const MUSIC_CATEGORIES: MusicCategoryInfo[] = [
  {
    id: "lofi-ghibli",
    label: "Ghibli & Lo-Fi",
    description: "Joe Hisaishi piano waltzes & late-night study beats",
  },
  {
    id: "classical",
    label: "Piano & Classical",
    description: "Debussy, Satie, Chopin, Pachelbel & Yiruma",
  },
  {
    id: "peanuts",
    label: "Jazz & Holiday",
    description: "Vince Guaraldi Trio, warm solo piano & acoustic holiday classics",
  },
  {
    id: "undertale",
    label: "Undertale",
    description: "Toby Fox · Snowdin, Snowy & cozy acoustic themes",
  },
  {
    id: "minecraft",
    label: "Minecraft",
    description: "C418 · Volume Alpha nostalgic ambient pianos",
  },
  {
    id: "stardew",
    label: "Stardew Valley",
    description: "ConcernedApe · Winter valleys & serene towns",
  },
  {
    id: "celeste",
    label: "Celeste",
    description: "Lena Raine · Snowy mountain climbs & lullabies",
  },
  {
    id: "nintendo",
    label: "Nintendo Winter",
    description: "Animal Crossing, Zelda, Mario, Banjo, Metroid & EarthBound",
  },
];

export type MusicTrackId =
  // Ghibli & Lo-Fi
  | "yt-ghibli-merry"
  | "yt-ghibli-summer"
  | "yt-ghibli-totoro"
  | "yt-lofi-1am"
  // Piano & Classical
  | "yt-class-clair"
  | "yt-class-satie"
  | "yt-class-river"
  | "yt-class-nocturne"
  | "yt-class-canon"
  // Peanuts / Vince Guaraldi Trio
  | "yt-peanuts-linus"
  | "yt-peanuts-christmas-time"
  | "yt-peanuts-skating"
  | "yt-peanuts-tannenbaum"
  | "yt-peanuts-coming"
  // Undertale
  | "yt-snowdin"
  | "yt-snowy"
  | "yt-home"
  | "yt-fallen-down"
  | "yt-shop"
  | "yt-quiet-water"
  // Minecraft
  | "yt-sweden"
  | "yt-subwoofer"
  | "yt-mice-venus"
  | "yt-wet-hands"
  | "yt-haggstrom"
  | "yt-living-mice"
  // Stardew Valley
  | "yt-nocturne-ice"
  | "yt-wind-still"
  | "yt-winter-ancient"
  | "yt-cloud-country"
  | "yt-stardew-overture"
  // Celeste
  | "yt-celeste-steps"
  | "yt-celeste-quiet"
  | "yt-celeste-awake"
  | "yt-celeste-resurrections"
  | "yt-celeste-goth"
  // Nintendo Winter
  | "yt-ac-5pm-snow"
  | "yt-ac-winter"
  | "yt-rito-village"
  | "yt-cool-mountain"
  | "yt-frappe-snowland"
  | "yt-freezeezy"
  | "yt-phendrana"
  | "yt-earthbound-snowman"
  // Studio Cozy Offline MP3s
  | "jazz-brunch"
  | "winter-chimes"
  | "jingle-bells-calm"
  | "deck-the-halls"
  | "pixelland"
  // Special
  | "yt-custom"
  | "none";

export const DEFAULT_MUSIC_TRACK_ID: MusicTrackId = "jazz-brunch";

export type MusicLoopMode = "bgm" | "loop" | "once";

export interface MusicPlaybackSettings {
  startSec?: number;
  endSec?: number;
  loopMode: MusicLoopMode;
  loopStartSec?: number;
}

export interface CustomAudioSnippetInput {
  name: string;
  dataUrl: string;
  startSec: number;
  durationSec: number;
}

export interface CustomYoutubeInput {
  videoId: string;
  title: string;
  startSec: number;
  durationSec?: number;
}

export interface MusicTrackDefinition {
  id: MusicTrackId;
  title: string;
  subtitle: string;
  game?: string;
  category: MusicCategory;
  vibeTag: string;
  source: "mp3" | "youtube" | "none";
  audioPath?: string;
  youtubeId?: string;
  defaultStartSec?: number;
  featured?: boolean;
  isGameOst?: boolean;
  durationSec?: number;
  bgmLoopStartSec?: number;
  bgmLoopEndSec?: number;
  coverGradient?: string;
  /** Sound Check loudness compensation in dB (-12 to +6) */
  loudnessOffsetDb?: number;
}

export const MUSIC_TRACKS: MusicTrackDefinition[] = [
  // ── Ghibli & Lo-Fi ───────────────────────────────────────────────────────────
  {
    id: "yt-ghibli-merry",
    title: "Merry-Go-Round of Life — Howl's Moving Castle",
    subtitle: "Joe Hisaishi · Sweeping waltz piano romance",
    category: "lofi-ghibli",
    vibeTag: "Waltz",
    source: "youtube",
    youtubeId: "lB4PRX737-0",
    featured: true,
    durationSec: 328,
    loudnessOffsetDb: 0.5,
  },
  {
    id: "yt-ghibli-summer",
    title: "One Summer's Day — Spirited Away",
    subtitle: "Joe Hisaishi · Nostalgic delicate piano solo",
    category: "lofi-ghibli",
    vibeTag: "Nostalgic",
    source: "youtube",
    youtubeId: "TK1Ij_-mank",
    featured: true,
    durationSec: 245,
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-ghibli-totoro",
    title: "Path of the Wind — My Neighbor Totoro",
    subtitle: "Joe Hisaishi · Breezy enchanted forest piano",
    category: "lofi-ghibli",
    vibeTag: "Storybook",
    source: "youtube",
    youtubeId: "asB23WeoyM0",
    durationSec: 213,
    loudnessOffsetDb: 0.5,
  },
  {
    id: "yt-lofi-1am",
    title: "1 A.M Study Session — Cozy Lo-Fi",
    subtitle: "Lofi Girl · Late-night vinyl beats & rain warmth",
    category: "lofi-ghibli",
    vibeTag: "Chill Lo-Fi",
    source: "youtube",
    youtubeId: "lTRiuFIWV54",
    featured: true,
    isGameOst: true,
    durationSec: 3600,
    bgmLoopStartSec: 0,
    loudnessOffsetDb: -0.5,
  },

  // ── Piano & Classical ────────────────────────────────────────────────────────
  {
    id: "yt-class-clair",
    title: "Clair de Lune — Claude Debussy",
    subtitle: "Moonlit French impressionist piano",
    category: "classical",
    vibeTag: "Moonlit",
    source: "youtube",
    youtubeId: "WNcsUNKlAKw",
    featured: true,
    durationSec: 314,
    loudnessOffsetDb: 2.0,
  },
  {
    id: "yt-class-satie",
    title: "Gymnopédie No. 1 — Erik Satie",
    subtitle: "Slow meditative velvet piano",
    category: "classical",
    vibeTag: "Serene",
    source: "youtube",
    youtubeId: "2WfaotSK3mI",
    durationSec: 245,
    loudnessOffsetDb: 2.0,
  },
  {
    id: "yt-class-river",
    title: "River Flows in You — Yiruma",
    subtitle: "Heartfelt contemporary grand piano",
    category: "classical",
    vibeTag: "Heartfelt",
    source: "youtube",
    youtubeId: "7maJOI3QMu0",
    featured: true,
    durationSec: 190,
    loudnessOffsetDb: 0.5,
  },
  {
    id: "yt-class-nocturne",
    title: "Nocturne Op. 9 No. 2 — Chopin",
    subtitle: "Warm golden-hour classical lyricism",
    category: "classical",
    vibeTag: "Evening",
    source: "youtube",
    youtubeId: "9E6b3swbnWg",
    durationSec: 270,
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-class-canon",
    title: "Canon in D Major — Pachelbel",
    subtitle: "Timeless strings & ceremonial grace",
    category: "classical",
    vibeTag: "Timeless",
    source: "youtube",
    youtubeId: "NlprozGcs80",
    durationSec: 300,
    loudnessOffsetDb: 0.5,
  },

  // ── Peanuts / Snoopy (Vince Guaraldi Trio) ───────────────────────────────────
  {
    id: "yt-peanuts-linus",
    title: "Linus And Lucy — Vince Guaraldi Trio",
    subtitle: "Peanuts Classic · Signature jazzy piano bounce",
    game: "Peanuts / Snoopy",
    category: "peanuts",
    vibeTag: "Iconic",
    source: "youtube",
    youtubeId: "x6zypc_LhnM",
    featured: true,
    loudnessOffsetDb: -2.5,
  },
  {
    id: "yt-peanuts-christmas-time",
    title: "Christmas Time Is Here (Instrumental) — Vince Guaraldi Trio",
    subtitle: "A Charlie Brown Christmas · Warm waltz jazz",
    game: "Peanuts / Snoopy",
    category: "peanuts",
    vibeTag: "Nostalgic",
    source: "youtube",
    youtubeId: "YvI_FNrczzQ",
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-peanuts-skating",
    title: "Skating — Vince Guaraldi Trio",
    subtitle: "A Charlie Brown Christmas · Frosted ice piano swirl",
    game: "Peanuts / Snoopy",
    category: "peanuts",
    vibeTag: "Winter Ice",
    source: "youtube",
    youtubeId: "Kn4Y3sHyfsg",
    loudnessOffsetDb: -1.5,
  },
  {
    id: "yt-peanuts-tannenbaum",
    title: "O Tannenbaum — Vince Guaraldi Trio",
    subtitle: "A Charlie Brown Christmas · Cozy supper-club swing",
    game: "Peanuts / Snoopy",
    category: "peanuts",
    vibeTag: "Holiday Jazz",
    source: "youtube",
    youtubeId: "_fh133ZO1AE",
    loudnessOffsetDb: -1.5,
  },
  {
    id: "yt-peanuts-coming",
    title: "Christmas Is Coming — Vince Guaraldi Trio",
    subtitle: "A Charlie Brown Christmas · Cheerful upbeat trio",
    game: "Peanuts / Snoopy",
    category: "peanuts",
    vibeTag: "Upbeat Jazz",
    source: "youtube",
    youtubeId: "VVB18xbRMI4",
    loudnessOffsetDb: -2.0,
  },

  // ── Undertale (Toby Fox) ─────────────────────────────────────────────────────
  {
    id: "yt-snowdin",
    title: "Snowdin Town — Undertale",
    subtitle: "Toby Fox · Warm snowy village",
    game: "Undertale",
    category: "undertale",
    vibeTag: "Cozy Town",
    source: "youtube",
    youtubeId: "LETChg7kPJo",
    featured: true,
    isGameOst: true,
    bgmLoopStartSec: 6,
    loudnessOffsetDb: -1.5,
  },
  {
    id: "yt-snowy",
    title: "Snowy — Undertale",
    subtitle: "Toby Fox · Quiet forest snowdrift piano",
    game: "Undertale",
    category: "undertale",
    vibeTag: "Snowfall",
    source: "youtube",
    youtubeId: "QZ1Jp-Wg7b0",
    isGameOst: true,
    bgmLoopStartSec: 4,
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-home",
    title: "Home — Undertale",
    subtitle: "Toby Fox · Warm acoustic guitar & fireplace",
    game: "Undertale",
    category: "undertale",
    vibeTag: "Fireside",
    source: "youtube",
    youtubeId: "0UkRqMFMZic",
    isGameOst: true,
    loudnessOffsetDb: 1.0,
  },
  {
    id: "yt-fallen-down",
    title: "Fallen Down — Undertale",
    subtitle: "Toby Fox · Gentle music-box warmth",
    game: "Undertale",
    category: "undertale",
    vibeTag: "Lullaby",
    source: "youtube",
    youtubeId: "qH5hM1ILuFQ",
    isGameOst: true,
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-shop",
    title: "Shop — Undertale",
    subtitle: "Toby Fox · Cozy snow shop chimes",
    game: "Undertale",
    category: "undertale",
    vibeTag: "Gentle",
    source: "youtube",
    youtubeId: "R0uNPIa-I9c",
    isGameOst: true,
    loudnessOffsetDb: 0.5,
  },
  {
    id: "yt-quiet-water",
    title: "Quiet Water — Undertale",
    subtitle: "Toby Fox · Peaceful crystalline bells",
    game: "Undertale",
    category: "undertale",
    vibeTag: "Serene",
    source: "youtube",
    youtubeId: "hGzkdQCvYz0",
    isGameOst: true,
    loudnessOffsetDb: 2.0,
  },

  // ── Minecraft (C418) ─────────────────────────────────────────────────────────
  {
    id: "yt-sweden",
    title: "Sweden — Minecraft",
    subtitle: "C418 · Volume Alpha nostalgic piano",
    game: "Minecraft",
    category: "minecraft",
    vibeTag: "Iconic",
    source: "youtube",
    youtubeId: "aBkTkxKDduc",
    featured: true,
    isGameOst: true,
    defaultStartSec: 12,
    bgmLoopStartSec: 12,
    loudnessOffsetDb: 2.0,
  },
  {
    id: "yt-subwoofer",
    title: "Subwoofer Lullaby — Minecraft",
    subtitle: "C418 · Dreamy pads & warm chime",
    game: "Minecraft",
    category: "minecraft",
    vibeTag: "Dreamy",
    source: "youtube",
    youtubeId: "Gpd85y_iTxY",
    isGameOst: true,
    loudnessOffsetDb: 2.0,
  },
  {
    id: "yt-mice-venus",
    title: "Mice on Venus — Minecraft",
    subtitle: "C418 · Soft piano reflections",
    game: "Minecraft",
    category: "minecraft",
    vibeTag: "Peaceful",
    source: "youtube",
    youtubeId: "DZ47H84Bc_Q",
    isGameOst: true,
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-wet-hands",
    title: "Wet Hands — Minecraft",
    subtitle: "C418 · Delicate solo acoustic piano",
    game: "Minecraft",
    category: "minecraft",
    vibeTag: "Acoustic",
    source: "youtube",
    youtubeId: "mukiMaOSLEs",
    isGameOst: true,
    loudnessOffsetDb: 2.5,
  },
  {
    id: "yt-haggstrom",
    title: "Haggstrom — Minecraft",
    subtitle: "C418 · Warm marimba & winter chimes",
    game: "Minecraft",
    category: "minecraft",
    vibeTag: "Marimba",
    source: "youtube",
    youtubeId: "laZusNy8QiY",
    isGameOst: true,
    loudnessOffsetDb: 1.0,
  },
  {
    id: "yt-living-mice",
    title: "Living Mice — Minecraft",
    subtitle: "C418 · Gentle synth bells & melody",
    game: "Minecraft",
    category: "minecraft",
    vibeTag: "Warm Synth",
    source: "youtube",
    youtubeId: "oGxQNQtnr6Q",
    isGameOst: true,
    loudnessOffsetDb: 1.5,
  },

  // ── Stardew Valley (ConcernedApe) ────────────────────────────────────────────
  {
    id: "yt-nocturne-ice",
    title: "Winter (Nocturne of Ice) — Stardew Valley",
    subtitle: "ConcernedApe · Sparkly winter synth & chimes",
    game: "Stardew Valley",
    category: "stardew",
    vibeTag: "Shimmering",
    source: "youtube",
    youtubeId: "kWIiTfmj4EM",
    isGameOst: true,
    bgmLoopStartSec: 8,
    loudnessOffsetDb: 1.0,
  },
  {
    id: "yt-wind-still",
    title: "Winter (The Wind Can Be Still) — Stardew Valley",
    subtitle: "ConcernedApe · Soft winter flute & strings",
    game: "Stardew Valley",
    category: "stardew",
    vibeTag: "Nostalgic",
    source: "youtube",
    youtubeId: "yXLdoacrFOQ",
    isGameOst: true,
    loudnessOffsetDb: 1.0,
  },
  {
    id: "yt-winter-ancient",
    title: "Winter (Ancient) — Stardew Valley",
    subtitle: "ConcernedApe · Serene valley snow",
    game: "Stardew Valley",
    category: "stardew",
    vibeTag: "Ambient",
    source: "youtube",
    youtubeId: "Zr-PHm_qLgg",
    isGameOst: true,
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-cloud-country",
    title: "Cloud Country — Stardew Valley",
    subtitle: "ConcernedApe · Calm dreamlike sky melody",
    game: "Stardew Valley",
    category: "stardew",
    vibeTag: "Dreamy",
    source: "youtube",
    youtubeId: "BLQpUG63iYI",
    isGameOst: true,
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-stardew-overture",
    title: "Stardew Valley Overture — Stardew Valley",
    subtitle: "ConcernedApe · Warm acoustic valley theme",
    game: "Stardew Valley",
    category: "stardew",
    vibeTag: "Classic",
    source: "youtube",
    youtubeId: "1I7vAflFKS4",
    isGameOst: true,
    bgmLoopStartSec: 10,
    loudnessOffsetDb: -1.0,
  },

  // ── Celeste (Lena Raine) ─────────────────────────────────────────────────────
  {
    id: "yt-celeste-steps",
    title: "First Steps — Celeste",
    subtitle: "Lena Raine · Crisp synth & snowy resolve",
    game: "Celeste",
    category: "celeste",
    vibeTag: "Mountain",
    source: "youtube",
    youtubeId: "N8OHSXvneOE",
    isGameOst: true,
    bgmLoopStartSec: 8,
    loudnessOffsetDb: -1.5,
  },
  {
    id: "yt-celeste-quiet",
    title: "Quiet and Falling — Celeste",
    subtitle: "Lena Raine · Delicate peak snowfall piano",
    game: "Celeste",
    category: "celeste",
    vibeTag: "Soft Piano",
    source: "youtube",
    youtubeId: "FjG0ivBT4lQ",
    isGameOst: true,
    loudnessOffsetDb: 2.0,
  },
  {
    id: "yt-celeste-awake",
    title: "Awake — Celeste",
    subtitle: "Lena Raine · Campfire piano & warm cello",
    game: "Celeste",
    category: "celeste",
    vibeTag: "Heartfelt",
    source: "youtube",
    youtubeId: "BFVyvGmwlmk",
    isGameOst: true,
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-celeste-resurrections",
    title: "Resurrections — Celeste",
    subtitle: "Lena Raine · Atmospheric chiptune build",
    game: "Celeste",
    category: "celeste",
    vibeTag: "Chiptune",
    source: "youtube",
    youtubeId: "1rwAvUvvQzQ",
    isGameOst: true,
    loudnessOffsetDb: -1.5,
  },
  {
    id: "yt-celeste-goth",
    title: "Little Goth — Celeste",
    subtitle: "Lena Raine · Playful warm winter bells",
    game: "Celeste",
    category: "celeste",
    vibeTag: "Playful",
    source: "youtube",
    youtubeId: "oHdSK43cIf8",
    isGameOst: true,
    loudnessOffsetDb: 0,
  },

  // ── Nintendo Winter Classics ─────────────────────────────────────────────────
  {
    id: "yt-ac-5pm-snow",
    title: "5 PM (Snow) — Animal Crossing: New Horizons",
    subtitle: "Cozy late-afternoon snowfall",
    game: "Animal Crossing",
    category: "nintendo",
    vibeTag: "Cozy Snow",
    source: "youtube",
    youtubeId: "UCEcS5IW6Fo",
    isGameOst: true,
    bgmLoopStartSec: 6,
    loudnessOffsetDb: 1.0,
  },
  {
    id: "yt-ac-winter",
    title: "Cozy Winter Mix — Animal Crossing",
    subtitle: "Relaxing winter island ambience",
    game: "Animal Crossing",
    category: "nintendo",
    vibeTag: "Chill Mix",
    source: "youtube",
    youtubeId: "Co9H8J955Ms",
    isGameOst: true,
    loudnessOffsetDb: 1.0,
  },
  {
    id: "yt-rito-village",
    title: "Rito Village (Night) — Zelda: BotW",
    subtitle: "Gentle woodwinds over snowy mountains",
    game: "Zelda: BotW",
    category: "nintendo",
    vibeTag: "Woodwinds",
    source: "youtube",
    youtubeId: "EUbS2LLmdX8",
    featured: true,
    isGameOst: true,
    bgmLoopStartSec: 9,
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-cool-mountain",
    title: "Cool, Cool Mountain (Orchestra) — Super Mario 64",
    subtitle: "Festive orchestral winter slide",
    game: "Super Mario 64",
    category: "nintendo",
    vibeTag: "Orchestral",
    source: "youtube",
    youtubeId: "zlZcar4cqP0",
    isGameOst: true,
    loudnessOffsetDb: -2.0,
  },
  {
    id: "yt-frappe-snowland",
    title: "Frappe Snowland / Sherbet Land — Mario Kart 64",
    subtitle: "Bright holiday bells & bouncy bass",
    game: "Mario Kart 64",
    category: "nintendo",
    vibeTag: "Jingle",
    source: "youtube",
    youtubeId: "VgXzJ6KjNSk",
    isGameOst: true,
    loudnessOffsetDb: -1.5,
  },
  {
    id: "yt-freezeezy",
    title: "Freezeezy Peak — Banjo-Kazooie",
    subtitle: "Grant Kirkhope · Sleigh bells & holiday cheer",
    game: "Banjo-Kazooie",
    category: "nintendo",
    vibeTag: "Sleigh Bells",
    source: "youtube",
    youtubeId: "Vw_p6el6xR4",
    isGameOst: true,
    bgmLoopStartSec: 7,
    loudnessOffsetDb: -2.5,
  },
  {
    id: "yt-phendrana",
    title: "Phendrana Drifts — Metroid Prime",
    subtitle: "Kenji Yamamoto · Shimmering ice synth & piano",
    game: "Metroid Prime",
    category: "nintendo",
    vibeTag: "Ice Cavern",
    source: "youtube",
    youtubeId: "ZbbUv1hz6mE",
    isGameOst: true,
    loudnessOffsetDb: 1.5,
  },
  {
    id: "yt-earthbound-snowman",
    title: "Snowman — EarthBound / Mother",
    subtitle: "Hirokazu Tanaka · Beloved nostalgic melody",
    game: "EarthBound",
    category: "nintendo",
    vibeTag: "Retro Classic",
    source: "youtube",
    youtubeId: "niE24aTdtns",
    isGameOst: true,
    loudnessOffsetDb: 0.5,
  },

  // ── Holiday & Acoustic Piano ─────────────────────────────────────────────────
  {
    id: "jazz-brunch",
    title: "Jazz Brunch (Vince-Style Piano)",
    subtitle: "Kevin MacLeod · Cozy piano trio",
    category: "peanuts",
    vibeTag: "Cozy Jazz",
    source: "mp3",
    audioPath: "/audio/jazz-brunch.mp3",
    featured: true,
    coverGradient: "linear-gradient(135deg, #D97706 0%, #7C2D12 100%)",
    loudnessOffsetDb: -0.5,
  },
  {
    id: "winter-chimes",
    title: "Winter Chimes",
    subtitle: "Kevin MacLeod · Solo piano & chimes",
    category: "peanuts",
    vibeTag: "Calm Snow",
    source: "mp3",
    audioPath: "/audio/winter-chimes.mp3",
    coverGradient: "linear-gradient(135deg, #0284C7 0%, #1E293B 100%)",
    loudnessOffsetDb: 1.0,
  },
  {
    id: "jingle-bells-calm",
    title: "Jingle Bells (Celesta & Strings)",
    subtitle: "Kevin MacLeod · Warm holiday arrangement",
    category: "peanuts",
    vibeTag: "Warm Holiday",
    source: "mp3",
    audioPath: "/audio/jingle-bells-calm.mp3",
    coverGradient: "linear-gradient(135deg, #DC2626 0%, #7F1D1D 100%)",
    loudnessOffsetDb: 0.5,
  },
  {
    id: "deck-the-halls",
    title: "Deck the Halls",
    subtitle: "Kevin MacLeod · Festive acoustic strings",
    category: "peanuts",
    vibeTag: "Festive",
    source: "mp3",
    audioPath: "/audio/deck-the-halls.mp3",
    coverGradient: "linear-gradient(135deg, #059669 0%, #064E3B 100%)",
    loudnessOffsetDb: -1.0,
  },
  {
    id: "pixelland",
    title: "Pixelland",
    subtitle: "Kevin MacLeod · Retro chiptune game theme",
    category: "nintendo",
    vibeTag: "Retro Game",
    source: "mp3",
    audioPath: "/audio/pixelland.mp3",
    isGameOst: true,
    coverGradient: "linear-gradient(135deg, #7C3AED 0%, #312E81 100%)",
    loudnessOffsetDb: -1.5,
  },
  {
    id: "none",
    title: "No Background Music",
    subtitle: "Subtle paper & unseal SFX only",
    category: "peanuts",
    vibeTag: "Quiet",
    source: "none",
    coverGradient: "linear-gradient(135deg, #475569 0%, #0F172A 100%)",
    loudnessOffsetDb: 0,
  },
];

const LEGACY_TRACK_MAP: Record<string, MusicTrackId> = {
  "lofi-hearth": "jazz-brunch",
  "jingle-bells": "jingle-bells-calm",
  "we-wish-you": "deck-the-halls",
  "silent-night": "winter-chimes",
  "snowfall-waltz": "winter-chimes",
};

export function normalizeMusicTrackId(value: unknown): MusicTrackId | undefined {
  if (typeof value !== "string") return undefined;
  if (value === "yt-custom") return "yt-custom";
  if (MUSIC_TRACKS.some((t) => t.id === value)) return value as MusicTrackId;
  return LEGACY_TRACK_MAP[value];
}

export function isValidMusicTrackId(value: unknown): value is MusicTrackId {
  return normalizeMusicTrackId(value) !== undefined;
}

export function getMusicTrackById(id?: string): MusicTrackDefinition {
  const normalized = normalizeMusicTrackId(id);
  if (normalized === "yt-custom") {
    return {
      id: "yt-custom",
      title: "Custom Game / Music Track",
      subtitle: "YouTube Embed Snippet",
      category: "peanuts",
      vibeTag: "Custom",
      source: "youtube",
      defaultStartSec: 0,
      loudnessOffsetDb: 0,
    };
  }
  if (normalized) {
    return MUSIC_TRACKS.find((t) => t.id === normalized) ?? MUSIC_TRACKS[0];
  }
  return MUSIC_TRACKS.find((t) => t.id === DEFAULT_MUSIC_TRACK_ID) ?? MUSIC_TRACKS[0];
}

/**
 * Extracts an 11-character YouTube video ID from any youtube.com, youtu.be,
 * music.youtube.com URL, or raw 11-character ID string.
 */
export function parseYoutubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();

    if (host === "youtu.be") {
      const seg = url.pathname.split("/").filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const v = url.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === "embed" || p === "shorts" || p === "live");
      if (embedIdx >= 0 && parts[embedIdx + 1]) {
        const cand = parts[embedIdx + 1];
        return /^[a-zA-Z0-9_-]{11}$/.test(cand) ? cand : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function looksLikeGameOstTitle(title: string): boolean {
  return /\b(ost|bgm|soundtrack|theme|town|village|menu|title screen|overworld|battle|lullaby|undertale|deltarune|zelda|mario|minecraft|stardew|celeste|animal crossing|pokemon|pokémon|kirby|metroid|persona|final fantasy|nintendo|earthbound|chrono|hollow knight)\b/i.test(
    title,
  );
}

export function parseDurationLabelToSec(label?: string): number | undefined {
  if (!label) return undefined;
  const parts = label
    .trim()
    .split(":")
    .map((p) => Number.parseInt(p, 10));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return undefined;
}

export interface ThemeSuggestionInput {
  id?: string;
  name?: string;
  description?: string;
  series?: string;
  defaultGreeting?: { headline?: string; body?: string };
}

export interface ThemeMusicSuggestions {
  reason: string;
  tracks: MusicTrackDefinition[];
}

function resolveTracksByIds(ids: MusicTrackId[]): MusicTrackDefinition[] {
  const byId = new Map(MUSIC_TRACKS.map((t) => [t.id, t]));
  return ids
    .map((id) => byId.get(id))
    .filter((t): t is MusicTrackDefinition => Boolean(t && t.source !== "none"));
}

/**
 * Selects up to 6 soundtrack recommendations tailored to the active card theme.
 */
export function getSuggestedTracksForTheme(
  theme?: ThemeSuggestionInput | null,
): ThemeMusicSuggestions {
  const themeName = theme?.name?.trim() || "this card";
  const text = [
    theme?.id,
    theme?.name,
    theme?.series,
    theme?.description,
    theme?.defaultGreeting?.headline,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/(peanuts|snoopy|woodstock)/.test(text)) {
    return {
      reason: `Cozy piano jazz & winter picks for ${themeName}`,
      tracks: resolveTracksByIds([
        "yt-peanuts-christmas-time",
        "yt-peanuts-linus",
        "yt-peanuts-skating",
        "yt-snowdin",
        "yt-ac-5pm-snow",
        "jazz-brunch",
      ]),
    };
  }

  if (/(sakura|blossom|cherry|spring|floral)/.test(text)) {
    return {
      reason: `Gentle piano & spring waltzes for ${themeName}`,
      tracks: resolveTracksByIds([
        "yt-ghibli-merry",
        "yt-ghibli-summer",
        "yt-class-river",
        "yt-ghibli-totoro",
        "yt-class-satie",
        "yt-stardew-overture",
      ]),
    };
  }

  if (/(aurora|midnight|starry|boreal|night|moon)/.test(text)) {
    return {
      reason: `Moonlit & nocturnal picks for ${themeName}`,
      tracks: resolveTracksByIds([
        "yt-class-clair",
        "yt-class-nocturne",
        "yt-nocturne-ice",
        "yt-phendrana",
        "yt-celeste-awake",
        "yt-sweden",
      ]),
    };
  }

  if (/(matcha|café|cafe|coffee|latte|tea)/.test(text)) {
    return {
      reason: `Warm lo-fi & acoustic café picks for ${themeName}`,
      tracks: resolveTracksByIds([
        "yt-lofi-1am",
        "yt-ac-winter",
        "yt-home",
        "yt-class-satie",
        "jazz-brunch",
        "yt-wet-hands",
      ]),
    };
  }

  if (/(golden|confetti|celebrat|birthday|cheers|party)/.test(text)) {
    return {
      reason: `Bright & celebratory picks for ${themeName}`,
      tracks: resolveTracksByIds([
        "yt-class-canon",
        "yt-ghibli-merry",
        "yt-peanuts-linus",
        "yt-stardew-overture",
        "yt-cool-mountain",
        "yt-class-river",
      ]),
    };
  }

  if (/(coastal|airmail|ocean|sea|riviera|summer|beach)/.test(text)) {
    return {
      reason: `Breezy nostalgic picks for ${themeName}`,
      tracks: resolveTracksByIds([
        "yt-ghibli-summer",
        "yt-ghibli-totoro",
        "yt-cloud-country",
        "yt-lofi-1am",
        "yt-class-satie",
        "yt-mice-venus",
      ]),
    };
  }

  if (/(pastel|cloud|dream|lavender|hugs)/.test(text)) {
    return {
      reason: `Soft dreamy lullabies for ${themeName}`,
      tracks: resolveTracksByIds([
        "yt-class-clair",
        "yt-ghibli-totoro",
        "yt-fallen-down",
        "yt-celeste-quiet",
        "yt-ac-5pm-snow",
        "yt-class-river",
      ]),
    };
  }

  if (/(winter|cabin|snow|christmas|holiday|lights)/.test(text)) {
    return {
      reason: `Warm winter & fireside picks for ${themeName}`,
      tracks: resolveTracksByIds([
        "yt-snowdin",
        "yt-rito-village",
        "yt-peanuts-skating",
        "yt-nocturne-ice",
        "winter-chimes",
        "yt-sweden",
      ]),
    };
  }

  return {
    reason: "Versatile soundtracks for your card",
    tracks: resolveTracksByIds([
      "yt-ghibli-merry",
      "yt-class-clair",
      "yt-lofi-1am",
      "yt-class-river",
      "yt-sweden",
      "yt-ac-winter",
    ]),
  };
}

export function getTrackArtworkUrl(
  track: MusicTrackDefinition,
  customYt?: CustomYoutubeInput | null,
): string | null {
  const id = track.id === "yt-custom" ? customYt?.videoId : track.youtubeId;
  return id ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg` : null;
}

export function getDefaultPlaybackForTrack(
  track: MusicTrackDefinition,
  customYt?: CustomYoutubeInput | null,
): MusicPlaybackSettings {
  if (track.id === "yt-custom") {
    const startSec = Math.max(0, Math.floor(customYt?.startSec ?? 0));
    const dur = Math.max(0, Math.floor(customYt?.durationSec ?? 0));
    const isOst = Boolean(customYt?.title && looksLikeGameOstTitle(customYt.title));
    const tailTrim = dur > 10 ? Math.min(4, Math.max(2, Math.round(dur * 0.018))) : 0;
    const defaultEndSec =
      dur > 10 ? Math.max(startSec + 4, dur - tailTrim) : undefined;
    return {
      startSec,
      ...(isOst && defaultEndSec !== undefined ? { endSec: defaultEndSec } : {}),
      loopMode: isOst ? "bgm" : "loop",
      ...(isOst ? { loopStartSec: startSec > 0 ? startSec : Math.min(4, Math.max(2, Math.round(dur * 0.02) || 4)) } : {}),
    };
  }
  const startSec = Math.max(0, Math.floor(track.defaultStartSec ?? 0));
  const dur = Math.max(0, Math.floor(track.durationSec ?? 0));
  const isOst = Boolean(track.isGameOst || track.bgmLoopStartSec !== undefined);
  const tailTrim = dur > 10 ? Math.min(4, Math.max(2, Math.round(dur * 0.018))) : 0;
  const computedEnd =
    typeof track.bgmLoopEndSec === "number"
      ? track.bgmLoopEndSec
      : isOst && dur > 10
        ? Math.max(startSec + 4, dur - tailTrim)
        : undefined;
  return {
    ...(startSec > 0 ? { startSec } : {}),
    ...(computedEnd !== undefined ? { endSec: computedEnd } : {}),
    loopMode: isOst ? "bgm" : "loop",
    ...(isOst
      ? { loopStartSec: track.bgmLoopStartSec ?? (startSec > 0 ? startSec : 4) }
      : {}),
  };
}

export interface ActiveYoutubeSpec {
  videoId: string;
  startSec: number;
  endSec?: number;
  durationSec?: number;
  loopMode: MusicLoopMode;
  loopStartSec?: number;
  title: string;
  loudnessOffsetDb: number;
}

export interface MusicSnapshot {
  isPlaying: boolean;
  autoplayBlocked: boolean;
  trackId: MusicTrackId;
  title: string;
  isCustomAudio: boolean;
  currentTimeSec: number;
  durationSec: number;
  activeYoutube: ActiveYoutubeSpec | null;
}

const SERVER_MUSIC_SNAPSHOT: MusicSnapshot = {
  isPlaying: false,
  autoplayBlocked: false,
  trackId: DEFAULT_MUSIC_TRACK_ID,
  title: "Jazz Brunch (Vince-Style Piano)",
  isCustomAudio: false,
  currentTimeSec: 0,
  durationSec: 0,
  activeYoutube: null,
};

let currentSnapshot: MusicSnapshot = { ...SERVER_MUSIC_SNAPSHOT };
const musicListeners = new Set<() => void>();

let audioElement: HTMLAudioElement | null = null;
let audioSourceNode: MediaElementAudioSourceNode | null = null;
let audioGainNode: GainNode | null = null;
let currentAudioMeasuredGain = 1;
let customLoopStartSec = 0;
let customLoopEndSec = 15;
let customLoopMode: MusicLoopMode = "loop";
let customLoopActive = false;
let youtubeSeekHandler: ((sec: number) => void) | null = null;
let youtubeRetryHandler: (() => void) | null = null;

function notifyMusicListeners() {
  for (const listener of musicListeners) {
    listener();
  }
}

export function subscribeMusicState(listener: () => void): () => void {
  musicListeners.add(listener);
  return () => {
    musicListeners.delete(listener);
  };
}

export function getMusicSnapshot(): MusicSnapshot {
  if (typeof window === "undefined") {
    return SERVER_MUSIC_SNAPSHOT;
  }
  return currentSnapshot;
}

export function useMusicState(): MusicSnapshot {
  return useSyncExternalStore(
    subscribeMusicState,
    getMusicSnapshot,
    () => SERVER_MUSIC_SNAPSHOT,
  );
}

export function registerYoutubeSeekHandler(fn: ((sec: number) => void) | null): void {
  youtubeSeekHandler = fn;
}

export function registerYoutubeRetryHandler(fn: (() => void) | null): void {
  youtubeRetryHandler = fn;
}

export function setMusicAutoplayBlocked(blocked: boolean): void {
  if (currentSnapshot.autoplayBlocked === blocked) return;
  currentSnapshot = {
    ...currentSnapshot,
    autoplayBlocked: blocked,
  };
  notifyMusicListeners();
}

export function retryBlockedAudio(): boolean {
  getAudioContext();
  if (audioElement) {
    const playAttempt = audioElement.play();
    if (playAttempt && typeof playAttempt.catch === "function") {
      void playAttempt
        .then(() => {
          setMusicAutoplayBlocked(false);
        })
        .catch(() => {
          setMusicAutoplayBlocked(true);
        });
    }
    return true;
  }
  if (currentSnapshot.activeYoutube && youtubeRetryHandler) {
    youtubeRetryHandler();
    return true;
  }
  return false;
}

export function reportYoutubeTelemetry(currentTimeSec: number, durationSec: number): void {
  const safeCur = Math.max(0, Number.isFinite(currentTimeSec) ? currentTimeSec : 0);
  const safeDur =
    Number.isFinite(durationSec) && durationSec > 0
      ? durationSec
      : currentSnapshot.durationSec;
  if (
    Math.abs(currentSnapshot.currentTimeSec - safeCur) < 0.2 &&
    Math.abs(currentSnapshot.durationSec - safeDur) < 0.5
  ) {
    return;
  }
  currentSnapshot = {
    ...currentSnapshot,
    currentTimeSec: safeCur,
    durationSec: safeDur,
  };
  notifyMusicListeners();
}

export function seekMusicTo(sec: number): void {
  const target = Math.max(0, sec);
  if (audioElement) {
    const maxT =
      Number.isFinite(audioElement.duration) && audioElement.duration > 0
        ? Math.max(0, audioElement.duration - 0.1)
        : target;
    audioElement.currentTime = Math.min(maxT, target);
    currentSnapshot = { ...currentSnapshot, currentTimeSec: audioElement.currentTime };
    notifyMusicListeners();
    return;
  }
  if (youtubeSeekHandler) {
    youtubeSeekHandler(target);
    currentSnapshot = { ...currentSnapshot, currentTimeSec: target };
    notifyMusicListeners();
  }
}

function clearAudioElement() {
  customLoopActive = false;
  currentAudioMeasuredGain = 1;
  if (audioSourceNode) {
    try {
      audioSourceNode.disconnect();
    } catch {
      // Ignore already-disconnected nodes
    }
    audioSourceNode = null;
  }
  if (audioGainNode) {
    try {
      audioGainNode.disconnect();
    } catch {
      // Ignore already-disconnected nodes
    }
    audioGainNode = null;
  }
  if (audioElement) {
    audioElement.pause();
    audioElement.src = "";
    audioElement = null;
  }
}

function attachWebAudioGain(audio: HTMLAudioElement, targetGain: number): void {
  const ctx = getAudioContext();
  if (!ctx || typeof ctx.createMediaElementSource !== "function") {
    audio.volume = targetGain;
    return;
  }
  try {
    const source = ctx.createMediaElementSource(audio);
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(targetGain, ctx.currentTime);
    source.connect(gainNode);
    gainNode.connect(ctx.destination);
    audioSourceNode = source;
    audioGainNode = gainNode;
    // Let Web Audio GainNode enforce volume (HTMLAudioElement.volume is read-only 1.0 on iOS)
    audio.volume = 1;
  } catch {
    audio.volume = targetGain;
  }
}

function applyCurrentAudioGain(vol: number): void {
  const clamped = Math.max(0, Math.min(1, vol));
  if (audioGainNode) {
    const ctx = getAudioContext();
    if (ctx) {
      audioGainNode.gain.setTargetAtTime(clamped, ctx.currentTime, 0.03);
    } else {
      audioGainNode.gain.value = clamped;
    }
    return;
  }
  if (audioElement) {
    audioElement.volume = clamped;
  }
}

function computeEffectiveAudioVolume(fallbackGain = 1): number {
  const scGain = getSoundCheckEnabled()
    ? currentAudioMeasuredGain !== 1
      ? currentAudioMeasuredGain
      : fallbackGain
    : 1;
  const baseGain = perceptualVolumeGain(getMasterVolume());
  return Math.max(0, Math.min(1, baseGain * 0.48 * scGain));
}

export function stopMusic(): void {
  clearAudioElement();
  if (!currentSnapshot.isPlaying && !currentSnapshot.activeYoutube && !currentSnapshot.autoplayBlocked) {
    return;
  }
  currentSnapshot = {
    ...currentSnapshot,
    isPlaying: false,
    autoplayBlocked: false,
    currentTimeSec: 0,
    activeYoutube: null,
  };
  notifyMusicListeners();
}

export function startMusicTrack(
  trackId: MusicTrackId,
  customAudio?: CustomAudioSnippetInput | null,
  customYoutube?: CustomYoutubeInput | null,
  playback?: MusicPlaybackSettings | null,
): void {
  if (typeof window === "undefined") return;

  // Unlock shared Web Audio context synchronously inside user gesture on mobile Safari/iOS
  getAudioContext();
  clearAudioElement();

  if (customAudio?.dataUrl) {
    const audio = new Audio(customAudio.dataUrl);
    audio.preload = "auto";
    audio.setAttribute("playsinline", "true");
    (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    customLoopActive = true;
    customLoopMode = "loop";
    customLoopStartSec = Math.max(0, customAudio.startSec || 0);
    const clipLen = Math.max(3, Math.min(30, customAudio.durationSec || 15));
    customLoopEndSec = customLoopStartSec + clipLen;
    attachWebAudioGain(audio, computeEffectiveAudioVolume(1));

    void analyzeAudioUrlSoundCheckGain(customAudio.dataUrl).then((gain) => {
      if (audioElement !== audio) return;
      currentAudioMeasuredGain = gain;
      applyCurrentAudioGain(computeEffectiveAudioVolume(1));
    });

    audio.addEventListener("playing", () => {
      if (audioElement === audio) setMusicAutoplayBlocked(false);
    });

    audio.addEventListener("loadedmetadata", () => {
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      if (dur > 0) {
        audio.currentTime = Math.min(customLoopStartSec, Math.max(0, dur - 1));
      }
      currentSnapshot = { ...currentSnapshot, durationSec: dur };
      notifyMusicListeners();
    });

    audio.addEventListener("timeupdate", () => {
      if (!customLoopActive) return;
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      const effectiveEnd =
        dur > 0 ? Math.min(customLoopEndSec, dur) : customLoopEndSec;
      if (audio.currentTime >= effectiveEnd || audio.ended) {
        audio.currentTime = customLoopStartSec;
        void audio.play().catch(() => {});
      }
      currentSnapshot = {
        ...currentSnapshot,
        currentTimeSec: audio.currentTime,
        ...(dur > 0 ? { durationSec: dur } : {}),
      };
      notifyMusicListeners();
    });

    audioElement = audio;
    const playAttempt = audio.play();
    if (playAttempt && typeof playAttempt.catch === "function") {
      void playAttempt
        .then(() => {
          if (audioElement === audio) setMusicAutoplayBlocked(false);
        })
        .catch(() => {
          if (audioElement === audio) setMusicAutoplayBlocked(true);
        });
    }

    currentSnapshot = {
      isPlaying: true,
      autoplayBlocked: false,
      trackId,
      title: customAudio.name.replace(/\.[^.]+$/, ""),
      isCustomAudio: true,
      currentTimeSec: customLoopStartSec,
      durationSec: clipLen,
      activeYoutube: null,
    };
    notifyMusicListeners();
    return;
  }

  const normalized = normalizeMusicTrackId(trackId) ?? DEFAULT_MUSIC_TRACK_ID;
  const track = getMusicTrackById(normalized);
  const resolvedPlayback = playback ?? getDefaultPlaybackForTrack(track, customYoutube);

  if (track.source === "none") {
    currentSnapshot = {
      isPlaying: false,
      autoplayBlocked: false,
      trackId: "none",
      title: track.title,
      isCustomAudio: false,
      currentTimeSec: 0,
      durationSec: 0,
      activeYoutube: null,
    };
    notifyMusicListeners();
    return;
  }

  if (track.source === "youtube") {
    const videoId =
      normalized === "yt-custom"
        ? customYoutube?.videoId ?? ""
        : track.youtubeId ?? "";
    const startSec = Math.max(
      0,
      Math.floor(
        resolvedPlayback.startSec ??
          (normalized === "yt-custom"
            ? customYoutube?.startSec ?? 0
            : track.defaultStartSec ?? 0),
      ),
    );
    const endSec =
      typeof resolvedPlayback.endSec === "number" && resolvedPlayback.endSec > startSec + 1
        ? Math.floor(resolvedPlayback.endSec)
        : undefined;
    const loopMode: MusicLoopMode = resolvedPlayback.loopMode ?? (track.isGameOst ? "bgm" : "loop");
    const loopStartSec =
      typeof resolvedPlayback.loopStartSec === "number"
        ? Math.max(0, Math.floor(resolvedPlayback.loopStartSec))
        : track.bgmLoopStartSec;
    const title =
      normalized === "yt-custom" && customYoutube?.title.trim()
        ? customYoutube.title.trim()
        : track.title;
    const knownDuration =
      normalized === "yt-custom"
        ? customYoutube?.durationSec ?? 0
        : track.durationSec ?? 0;

    if (!videoId) {
      currentSnapshot = {
        isPlaying: false,
        autoplayBlocked: false,
        trackId: normalized,
        title,
        isCustomAudio: false,
        currentTimeSec: 0,
        durationSec: knownDuration,
        activeYoutube: null,
      };
      notifyMusicListeners();
      return;
    }

    currentSnapshot = {
      isPlaying: true,
      autoplayBlocked: false,
      trackId: normalized,
      title,
      isCustomAudio: false,
      currentTimeSec: startSec,
      durationSec: knownDuration,
      activeYoutube: {
        videoId,
        startSec,
        ...(endSec !== undefined ? { endSec } : {}),
        ...(knownDuration > 0 ? { durationSec: knownDuration } : {}),
        loopMode,
        ...(loopStartSec !== undefined ? { loopStartSec } : {}),
        title,
        loudnessOffsetDb: track.loudnessOffsetDb ?? 0,
      },
    };
    notifyMusicListeners();
    return;
  }

  if (track.source === "mp3" && track.audioPath) {
    const audio = new Audio(track.audioPath);
    audio.preload = "auto";
    audio.setAttribute("playsinline", "true");
    (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    const startSec = Math.max(0, resolvedPlayback.startSec ?? 0);
    const loopMode: MusicLoopMode = resolvedPlayback.loopMode ?? (track.isGameOst ? "bgm" : "loop");
    const loopReturn = Math.max(0, resolvedPlayback.loopStartSec ?? startSec);
    customLoopActive = true;
    customLoopMode = loopMode;
    customLoopStartSec = loopMode === "bgm" ? loopReturn : startSec;
    customLoopEndSec =
      typeof resolvedPlayback.endSec === "number" && resolvedPlayback.endSec > startSec + 1
        ? resolvedPlayback.endSec
        : Number.POSITIVE_INFINITY;

    const presetGain = dbToLinearGain(track.loudnessOffsetDb ?? 0);
    currentAudioMeasuredGain = presetGain;
    attachWebAudioGain(audio, computeEffectiveAudioVolume(presetGain));

    void analyzeAudioUrlSoundCheckGain(track.audioPath).then((gain) => {
      if (audioElement !== audio) return;
      currentAudioMeasuredGain = gain;
      applyCurrentAudioGain(computeEffectiveAudioVolume(gain));
    });

    audio.addEventListener("playing", () => {
      if (audioElement === audio) setMusicAutoplayBlocked(false);
    });

    audio.addEventListener("loadedmetadata", () => {
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      if (dur > 0 && startSec > 0) {
        audio.currentTime = Math.min(startSec, Math.max(0, dur - 0.5));
      }
      currentSnapshot = { ...currentSnapshot, durationSec: dur };
      notifyMusicListeners();
    });

    audio.addEventListener("timeupdate", () => {
      if (!customLoopActive) return;
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      const naturalEnd = dur > 0 ? dur - 0.15 : Number.POSITIVE_INFINITY;
      const effectiveEnd = Math.min(customLoopEndSec, naturalEnd);
      const baseVol = computeEffectiveAudioVolume(presetGain);

      if (customLoopMode === "once") {
        const remaining = effectiveEnd - audio.currentTime;
        if (remaining > 0 && remaining <= 1.2) {
          applyCurrentAudioGain(Math.max(0, baseVol * (remaining / 1.2)));
        } else {
          applyCurrentAudioGain(baseVol);
        }
        if (audio.currentTime >= effectiveEnd || audio.ended) {
          stopMusic();
          return;
        }
      } else {
        if (audio.currentTime >= effectiveEnd || audio.ended) {
          audio.currentTime = Math.min(customLoopStartSec, Math.max(0, dur - 0.5));
          applyCurrentAudioGain(baseVol);
          void audio.play().catch(() => {});
        }
      }

      currentSnapshot = {
        ...currentSnapshot,
        currentTimeSec: audio.currentTime,
        ...(dur > 0 ? { durationSec: dur } : {}),
      };
      notifyMusicListeners();
    });

    audioElement = audio;
    const playAttempt = audio.play();
    if (playAttempt && typeof playAttempt.catch === "function") {
      void playAttempt
        .then(() => {
          if (audioElement === audio) setMusicAutoplayBlocked(false);
        })
        .catch(() => {
          if (audioElement === audio) setMusicAutoplayBlocked(true);
        });
    }

    currentSnapshot = {
      isPlaying: true,
      autoplayBlocked: false,
      trackId: track.id,
      title: track.title,
      isCustomAudio: false,
      currentTimeSec: startSec,
      durationSec: 0,
      activeYoutube: null,
    };
    notifyMusicListeners();
  }
}

export function toggleMusicTrack(
  trackId: MusicTrackId,
  customAudio?: CustomAudioSnippetInput | null,
  customYoutube?: CustomYoutubeInput | null,
  playback?: MusicPlaybackSettings | null,
): void {
  if (currentSnapshot.isPlaying) {
    stopMusic();
  } else {
    startMusicTrack(trackId, customAudio, customYoutube, playback);
  }
}

export function syncMusicVolume(): void {
  if (audioElement) {
    applyCurrentAudioGain(computeEffectiveAudioVolume(currentAudioMeasuredGain));
  }
}
