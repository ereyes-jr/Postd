import fs from "node:fs";
import path from "node:path";

interface TrackSpec {
  id: string;
  url: string;
  targetSeconds: number;
}

const TRACKS: TrackSpec[] = [
  {
    id: "winter-chimes",
    url: "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Winter%20Chimes.mp3",
    targetSeconds: 30,
  },
  {
    id: "jingle-bells-calm",
    url: "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Jingle%20Bells%20Calm.mp3",
    targetSeconds: 30,
  },
  {
    id: "jazz-brunch",
    url: "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Jazz%20Brunch.mp3",
    targetSeconds: 30,
  },
  {
    id: "pixelland",
    url: "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Pixelland.mp3",
    targetSeconds: 28,
  },
  {
    id: "deck-the-halls",
    url: "https://incompetech.com/music/royalty-free/mp3-royaltyfree/Deck%20the%20Halls%20B.mp3",
    targetSeconds: 30,
  },
];

// Bitrate tables for Layer III (kbps)
const BITRATE_MPEG1_L3 = [
  0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0,
];
const BITRATE_MPEG2_L3 = [
  0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0,
];
const SAMPLERATE_TABLE: Record<number, number[]> = {
  3: [44100, 48000, 32000], // MPEG 1
  2: [22050, 24000, 16000], // MPEG 2
  0: [11025, 12000, 8000], // MPEG 2.5
};

function parseFrameHeader(buf: Buffer, offset: number): { frameLen: number; durationSec: number } | null {
  if (offset + 4 > buf.length) return null;
  if (buf[offset] !== 0xff || (buf[offset + 1] & 0xe0) !== 0xe0) return null;

  const versionBits = (buf[offset + 1] >> 3) & 0x03;
  const layerBits = (buf[offset + 1] >> 1) & 0x03;
  if (versionBits === 1 || layerBits !== 1) return null; // Only Layer III

  const bitrateIdx = (buf[offset + 2] >> 4) & 0x0f;
  const sampleRateIdx = (buf[offset + 2] >> 2) & 0x03;
  const padding = (buf[offset + 2] >> 1) & 0x01;

  if (bitrateIdx === 0 || bitrateIdx === 15 || sampleRateIdx === 3) return null;

  const sampleRates = SAMPLERATE_TABLE[versionBits];
  if (!sampleRates) return null;
  const sampleRate = sampleRates[sampleRateIdx];
  const isMpeg1 = versionBits === 3;
  const bitrateKbps = isMpeg1 ? BITRATE_MPEG1_L3[bitrateIdx] : BITRATE_MPEG2_L3[bitrateIdx];
  const samplesPerFrame = isMpeg1 ? 1152 : 576;
  const frameLen = Math.floor(((samplesPerFrame / 8) * bitrateKbps * 1000) / sampleRate) + padding;
  if (frameLen < 24) return null;

  return {
    frameLen,
    durationSec: samplesPerFrame / sampleRate,
  };
}

function sliceMp3OnFrameBoundaries(buf: Buffer, targetSeconds: number): { sliced: Buffer; seconds: number; frames: number } {
  let offset = 0;

  // Skip ID3v2 tag if present
  if (buf.length >= 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    const tagSize =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    offset = 10 + tagSize;
  }

  // Advance to first double-confirmed MPEG frame
  while (offset + 4 < buf.length) {
    const info = parseFrameHeader(buf, offset);
    if (info && offset + info.frameLen + 4 <= buf.length && parseFrameHeader(buf, offset + info.frameLen)) {
      break;
    }
    offset++;
  }

  const startOffset = offset;
  let elapsed = 0;
  let frameCount = 0;
  let firstAudioFrameStart = startOffset;

  while (offset + 4 <= buf.length && elapsed < targetSeconds) {
    const info = parseFrameHeader(buf, offset);
    if (!info || offset + info.frameLen > buf.length) break;

    // Skip Xing / Info metadata frame at the start so VBR players report true truncated length
    const slice = buf.subarray(offset, offset + info.frameLen);
    if (frameCount === 0 && (slice.includes("Xing") || slice.includes("Info"))) {
      offset += info.frameLen;
      firstAudioFrameStart = offset;
      continue;
    }

    elapsed += info.durationSec;
    frameCount++;
    offset += info.frameLen;
  }

  return {
    sliced: buf.subarray(firstAudioFrameStart, offset),
    seconds: elapsed,
    frames: frameCount,
  };
}

async function main() {
  const outDir = path.resolve(process.cwd(), "public", "audio");
  fs.mkdirSync(outDir, { recursive: true });

  for (const track of TRACKS) {
    const targetPath = path.join(outDir, `${track.id}.mp3`);
    console.log(`Downloading ${track.id} from ${track.url}...`);
    const res = await fetch(track.url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} downloading ${track.url}`);
    }
    const raw = Buffer.from(await res.arrayBuffer());
    const { sliced, seconds, frames } = sliceMp3OnFrameBoundaries(raw, track.targetSeconds);
    if (sliced.length < 32_000) {
      throw new Error(`Sliced audio too small for ${track.id}: ${sliced.length} bytes`);
    }
    fs.writeFileSync(targetPath, sliced);
    console.log(
      `Saved ${track.id}.mp3 (${(sliced.length / 1024).toFixed(1)} KB, ${frames} frames, ${seconds.toFixed(1)}s)`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
