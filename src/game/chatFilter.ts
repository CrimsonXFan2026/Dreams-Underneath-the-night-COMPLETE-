import {
  SLANG_AND_RUDE_TERMS,
  TOTAL_REPHRASE_COUNT,
  pickNiceRephrase,
} from './chatRephrases';

export { TOTAL_REPHRASE_COUNT };

const BLOCKED_TERMS = [
  'fuck',
  'fucking',
  'shit',
  'bitch',
  'ass',
  'asshole',
  'bastard',
  'dick',
  'cock',
  'penis',
  'pussy',
  'vagina',
  'clit',
  'clitoris',
  'vulva',
  'labia',
  'scrotum',
  'testicle',
  'ballsack',
  'boob',
  'boobs',
  'tits',
  'titty',
  'breast',
  'breasts',
  'nipple',
  'nipples',
  'anal',
  'butt',
  'buttocks',
  'nude',
  'nudes',
  'naked',
  'nudity',
  'nsfw',
  'porn',
  'porno',
  'pornhub',
  'xxx',
  'hentai',
  'sex',
  'sexual',
  'erotic',
  'onlyfans',
  'rule34',
  'cum',
  'jizz',
  'dildo',
  'vibrator',
  'blowjob',
  'handjob',
  'masturbate',
  'genital',
  'genitalia',
  'cunt',
  'whore',
  'slut',
  'nigger',
  'nigga',
  'faggot',
  'fag',
  'retard',
  'kys',
  'kill yourself',
];

const MEDIA_EXPLICIT_SUBSTRINGS = [
  'dick',
  'cock',
  'penis',
  'pussy',
  'vagina',
  'clitoris',
  'vulva',
  'scrotum',
  'testicle',
  'ballsack',
  'boobs',
  'titty',
  'breasts',
  'nipple',
  'asshole',
  'buttocks',
  'nude',
  'nudes',
  'naked',
  'nudity',
  'nsfw',
  'porn',
  'porno',
  'pornhub',
  'xvideos',
  'xnxx',
  'xhamster',
  'redtube',
  'redgifs',
  'onlyfans',
  'rule34',
  'e621',
  'gelbooru',
  'danbooru',
  'nhentai',
  'hentai',
  'erotic',
  'dildo',
  'vibrator',
  'blowjob',
  'handjob',
  'masturbate',
  'genital',
  'cunt',
  'xxx',
  'fetish',
];

const AUDIO_EXPLICIT_SUBSTRINGS = [
  ...MEDIA_EXPLICIT_SUBSTRINGS,
  'moan',
  'moaning',
  'groan',
  'orgasm',
  'cumshot',
  'sextape',
  'earrape',
  'dirtytalk',
  'lewd',
  'erotica',
  'nsfwaudio',
  'hentaiaudio',
  'pornaudio',
];

const BLOCKED_PATTERNS = BLOCKED_TERMS.map((term) => {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'gi');
});

const ALL_REPHRASE_TERMS = Array.from(
  new Set([...BLOCKED_TERMS, ...SLANG_AND_RUDE_TERMS])
).sort((a, b) => b.length - a.length);

const REPHRASE_PATTERNS = ALL_REPHRASE_TERMS.map((term) => {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const needsBoundaryStart = /^[a-z0-9]/i.test(term);
  const needsBoundaryEnd = /[a-z0-9]$/i.test(term);
  const prefix = needsBoundaryStart ? '\\b' : '';
  const suffix = needsBoundaryEnd ? '\\b' : '';
  return new RegExp(`${prefix}${escaped}${suffix}`, 'gi');
});

export function filterChatText(raw: string, rephraseEnabled = true): string {
  if (!raw) return raw;
  let result = raw;
  if (rephraseEnabled) {
    let seed = 0;
    for (let i = 0; i < raw.length; i++) {
      seed = (seed + raw.charCodeAt(i)) & 0x7fffffff;
    }
    for (let i = 0; i < REPHRASE_PATTERNS.length; i++) {
      const pat = REPHRASE_PATTERNS[i];
      pat.lastIndex = 0;
      result = result.replace(pat, (match) => {
        seed += 1;
        return pickNiceRephrase(match, seed);
      });
    }
    return result;
  }
  for (let i = 0; i < BLOCKED_PATTERNS.length; i++) {
    const pat = BLOCKED_PATTERNS[i];
    pat.lastIndex = 0;
    result = result.replace(pat, (match) => '#'.repeat(Math.max(4, match.length)));
  }
  for (let i = 0; i < REPHRASE_PATTERNS.length; i++) {
    const pat = REPHRASE_PATTERNS[i];
    pat.lastIndex = 0;
    result = result.replace(pat, (match) => '#'.repeat(Math.max(4, match.length)));
  }
  return result;
}

function normalizeLeet(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
}

export function hasBlockedTerms(
  raw: string,
  aggressiveForMedia = false,
  includeAudioTerms = false
): boolean {
  if (!raw) return false;
  for (let i = 0; i < BLOCKED_PATTERNS.length; i++) {
    BLOCKED_PATTERNS[i].lastIndex = 0;
    if (BLOCKED_PATTERNS[i].test(raw)) {
      return true;
    }
  }
  const normalized = normalizeLeet(raw);
  const tokens = normalized.split(/[^a-z]+/).filter(Boolean);
  for (const tok of tokens) {
    if (BLOCKED_TERMS.includes(tok)) return true;
  }
  if (aggressiveForMedia) {
    const squashed = normalized.replace(/[^a-z]/g, '');
    const list = includeAudioTerms ? AUDIO_EXPLICIT_SUBSTRINGS : MEDIA_EXPLICIT_SUBSTRINGS;
    for (const bad of list) {
      if (squashed.includes(bad)) {
        return true;
      }
    }
  }
  return false;
}

export function isSafeMediaUrl(url: string): { safe: boolean; reason?: string } {
  const trimmed = url.trim();
  if (!trimmed) return { safe: false, reason: 'Empty media link.' };
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    // keep raw string
  }
  if (/^data:/i.test(trimmed)) {
    if (!/^data:image\/(gif|png|jpeg|jpg|webp);base64,/i.test(trimmed)) {
      return { safe: false, reason: 'Unsupported or unsafe image format blocked.' };
    }
  } else if (!/^https?:\/\//i.test(trimmed)) {
    return { safe: false, reason: 'Only HTTPS image/GIF links are allowed.' };
  }
  if (hasBlockedTerms(decoded, true)) {
    return {
      safe: false,
      reason: 'Image/GIF link blocked by automatic safety filter.',
    };
  }
  return { safe: true };
}

export function isSafeAudioUrl(url: string): { safe: boolean; reason?: string } {
  const trimmed = url.trim();
  if (!trimmed) return { safe: false, reason: 'Empty audio link.' };
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    // keep raw string
  }
  if (/^data:/i.test(trimmed)) {
    if (!/^data:audio\/(mpeg|mp3|wav|wave|x-wav|ogg|webm|mp4|aac|flac|x-m4a);base64,/i.test(trimmed)) {
      return { safe: false, reason: 'Unsupported or unsafe audio format blocked.' };
    }
    if (trimmed.length > 450_000) {
      return { safe: false, reason: 'Audio clip exceeds chat transfer size limit.' };
    }
  } else if (!/^https?:\/\//i.test(trimmed)) {
    return { safe: false, reason: 'Only HTTPS audio links are allowed.' };
  }
  if (hasBlockedTerms(decoded, true, true)) {
    return {
      safe: false,
      reason: 'Audio blocked by automatic safety filter.',
    };
  }
  return { safe: true };
}

function isHumanSkinPixel(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta < 14) return false;

  // HSV Hue & Saturation check to separate human skin from harmless dark/warm scenes
  let hue = 0;
  if (max === r) {
    hue = (((g - b) / delta) % 6) * 60;
  } else if (max === g) {
    hue = ((b - r) / delta + 2) * 60;
  } else {
    hue = ((r - g) / delta + 4) * 60;
  }
  if (hue < 0) hue += 360;
  const sat = max === 0 ? 0 : delta / max;
  if (hue > 36 && hue < 344) return false;
  if (sat < 0.16 || sat > 0.68) return false;

  // YCbCr skin-tone chrominance envelope across light & deep skin tones
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

  return (
    y >= 68 &&
    cb >= 80 &&
    cb <= 126 &&
    cr >= 136 &&
    cr <= 174 &&
    r > g + 8 &&
    r > b + 14
  );
}

interface DecodedImageSource {
  width: number;
  height: number;
  drawTo: (ctx: CanvasRenderingContext2D, targetW: number, targetH: number) => void;
  dispose: () => void;
}

async function decodeImageSource(file: File): Promise<DecodedImageSource | null> {
  try {
    if (typeof createImageBitmap === 'function') {
      const bmp = await createImageBitmap(file);
      return {
        width: bmp.width,
        height: bmp.height,
        drawTo: (ctx, w, h) => ctx.drawImage(bmp, 0, 0, w, h),
        dispose: () => bmp.close(),
      };
    }
  } catch {
    // fallback to HTMLImageElement
  }

  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width || 256,
        height: img.naturalHeight || img.height || 256,
        drawTo: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        dispose: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

function extractAsciiText(buf: ArrayBuffer, maxHead = 160_000, maxTail = 8_192): string {
  const total = buf.byteLength;
  const parts: Uint8Array[] = [new Uint8Array(buf, 0, Math.min(total, maxHead))];
  if (total > maxHead + maxTail) {
    parts.push(new Uint8Array(buf, total - maxTail, maxTail));
  } else if (total > maxHead) {
    parts.push(new Uint8Array(buf, maxHead, total - maxHead));
  }
  let ascii = '';
  for (const bytes of parts) {
    for (let i = 0; i < bytes.length; i++) {
      const c = bytes[i];
      if ((c >= 32 && c <= 126) || c === 10 || c === 13) {
        ascii += String.fromCharCode(c);
      } else if (ascii.length > 0 && ascii[ascii.length - 1] !== ' ') {
        ascii += ' ';
      }
    }
    ascii += ' ';
  }
  return ascii;
}

/**
 * Always-on local OS image/GIF safety inspection + automatic downscaling.
 * Runs automatically even when text Chat Filtering is turned OFF.
 * Allows any appropriate image (automatically compressing oversized device photos)
 * while blocking explicit filenames, metadata, SVG scripts, and explicit body/genital skin concentrations.
 */
export async function inspectImageFileForSafety(
  file: File
): Promise<{ safe: boolean; reason?: string; compressedDataUrl?: string }> {
  const isImageMime = file.type.startsWith('image/');
  const isImageExt = /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name || '');
  if ((!isImageMime && !isImageExt) || file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '')) {
    return {
      safe: false,
      reason: 'Only PNG, JPG, GIF, WebP, or AVIF images are permitted.',
    };
  }
  if (file.size > 25_000_000) {
    return {
      safe: false,
      reason: 'Image file exceeds 25MB limit.',
    };
  }
  if (hasBlockedTerms(file.name || '', true)) {
    return {
      safe: false,
      reason: 'Image blocked automatically: inappropriate filename.',
    };
  }

  try {
    const buf = await file.arrayBuffer();
    const ascii = extractAsciiText(buf);
    if (ascii && hasBlockedTerms(ascii, true)) {
      return {
        safe: false,
        reason: 'Image blocked by automatic metadata safety filter.',
      };
    }
  } catch {
    // ignore byte inspection error and continue to pixel inspection
  }

  if (typeof document === 'undefined') {
    return { safe: false, reason: 'Image inspection unavailable.' };
  }

  const source = await decodeImageSource(file);
  if (!source) {
    return {
      safe: false,
      reason: 'Could not read or verify image contents safely.',
    };
  }

  try {
    // Analyze pixels on 112x112 grid for explicit bare-body / genitalia concentrations
    const inspectCanvas = document.createElement('canvas');
    inspectCanvas.width = 112;
    inspectCanvas.height = 112;
    const inspectCtx = inspectCanvas.getContext('2d', { willReadFrequently: true });
    if (!inspectCtx) {
      return { safe: false, reason: 'Could not verify image pixels.' };
    }
    source.drawTo(inspectCtx, 112, 112);

    const { data } = inspectCtx.getImageData(0, 0, 112, 112);
    let opaqueCount = 0;
    let skinCount = 0;
    let centerOpaque = 0;
    let centerSkin = 0;
    let largestRowSkinRun = 0;

    const cMin = Math.floor(112 * 0.24);
    const cMax = Math.ceil(112 * 0.76);

    for (let y = 0; y < 112; y++) {
      let rowRun = 0;
      for (let x = 0; x < 112; x++) {
        const idx = (y * 112 + x) * 4;
        const a = data[idx + 3];
        if (a < 140) {
          rowRun = 0;
          continue;
        }
        opaqueCount++;
        const isCenter = x >= cMin && x <= cMax && y >= cMin && y <= cMax;
        if (isCenter) centerOpaque++;

        const skin = isHumanSkinPixel(data[idx], data[idx + 1], data[idx + 2]);
        if (skin) {
          skinCount++;
          if (isCenter) centerSkin++;
          rowRun++;
          if (rowRun > largestRowSkinRun) largestRowSkinRun = rowRun;
        } else {
          rowRun = 0;
        }
      }
    }

    if (opaqueCount > 240) {
      const overallRatio = skinCount / opaqueCount;
      const centerRatio = centerOpaque > 80 ? centerSkin / centerOpaque : 0;
      const runRatio = largestRowSkinRun / 112;

      if (overallRatio >= 0.34 || centerRatio >= 0.40 || (runRatio >= 0.56 && overallRatio >= 0.25)) {
        return {
          safe: false,
          reason: 'Image blocked by automatic safety filter (explicit/body content not allowed).',
        };
      }
    }

    // Safe image verified: preserve original if small (keeps animated GIFs animated),
    // otherwise auto-compress & resize smoothly so any safe photo/art fits chat limits.
    if (file.size <= 315_000) {
      try {
        const rawUrl = await readFileAsDataUrl(file);
        if (isSafeMediaUrl(rawUrl).safe && rawUrl.length <= 440_000) {
          return { safe: true, compressedDataUrl: rawUrl };
        }
      } catch {
        // fall through to canvas export
      }
    }

    const maxDims = [720, 560, 420, 320];
    const qualities = [0.84, 0.72, 0.58];
    const outCanvas = document.createElement('canvas');
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) {
      return { safe: false, reason: 'Could not prepare image for sending.' };
    }

    for (const maxEdge of maxDims) {
      const scale = Math.min(1, maxEdge / Math.max(1, source.width, source.height));
      const targetW = Math.max(1, Math.round(source.width * scale));
      const targetH = Math.max(1, Math.round(source.height * scale));
      outCanvas.width = targetW;
      outCanvas.height = targetH;
      outCtx.clearRect(0, 0, targetW, targetH);
      source.drawTo(outCtx, targetW, targetH);

      for (const q of qualities) {
        const webpUrl = outCanvas.toDataURL('image/webp', q);
        if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= 438_000) {
          return { safe: true, compressedDataUrl: webpUrl };
        }
        const jpgUrl = outCanvas.toDataURL('image/jpeg', q);
        if (jpgUrl.startsWith('data:image/jpeg') && jpgUrl.length <= 438_000) {
          return { safe: true, compressedDataUrl: jpgUrl };
        }
      }
    }

    return {
      safe: false,
      reason: 'Could not compress image small enough for chat.',
    };
  } finally {
    source.dispose();
  }
}

function encodeWavDataUrl(audioBuf: AudioBuffer, maxDataUrlLen = 435_000): string | null {
  const numChannels = audioBuf.numberOfChannels;
  const srcRate = audioBuf.sampleRate;
  const srcLen = audioBuf.length;
  if (srcLen <= 0 || numChannels <= 0) return null;

  // Mix channels to mono float array
  const mono = new Float32Array(srcLen);
  for (let c = 0; c < numChannels; c++) {
    const ch = audioBuf.getChannelData(c);
    for (let i = 0; i < srcLen; i++) {
      mono[i] += ch[i] / numChannels;
    }
  }

  // Max raw PCM bytes that fit cleanly inside base64 <= maxDataUrlLen
  // 'data:audio/wav;base64,' is 22 chars; base64 expands ~4/3.
  const maxWavBytes = Math.floor(((maxDataUrlLen - 24) * 3) / 4);
  const maxSamplesByBytes = Math.max(4000, Math.floor((maxWavBytes - 44) / 2));

  const candidateRates = [16000, 11025, 8000];
  let chosenRate = 8000;
  for (const r of candidateRates) {
    const neededSamples = Math.ceil((srcLen / srcRate) * r);
    if (neededSamples <= maxSamplesByBytes) {
      chosenRate = r;
      break;
    }
  }

  const ratio = srcRate / chosenRate;
  const outSamples = Math.min(maxSamplesByBytes, Math.max(1, Math.floor(srcLen / ratio)));
  const buffer = new ArrayBuffer(44 + outSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + outSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, chosenRate, true);
  view.setUint32(28, chosenRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, outSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < outSamples; i++) {
    const srcIdx = Math.min(srcLen - 1, Math.floor(i * ratio));
    const clamped = Math.max(-1, Math.min(1, mono[srcIdx]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x4000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const url = `data:audio/wav;base64,${btoa(binary)}`;
  return url.length <= maxDataUrlLen + 100 ? url : null;
}

/**
 * Always-on local OS audio safety analyzer & filter.
 * Inspects filename, ID3/RIFF/Vorbis/MP4 metadata, decodes PCM waveform to block
 * abusive earrape/clipped screaming audio and repetitive breathy vocal-formant moaning loops.
 */
export async function inspectAudioFileForSafety(
  file: File
): Promise<{ safe: boolean; reason?: string; compressedDataUrl?: string; durationSec?: number }> {
  const isAudioMime = file.type.startsWith('audio/');
  const isAudioExt = /\.(mp3|wav|ogg|m4a|webm|aac|flac)$/i.test(file.name || '');
  if (!isAudioMime && !isAudioExt) {
    return {
      safe: false,
      reason: 'Only MP3, WAV, OGG, M4A, WebM, AAC, or FLAC audio files are permitted.',
    };
  }
  if (file.size > 25_000_000) {
    return {
      safe: false,
      reason: 'Audio file exceeds 25MB limit.',
    };
  }
  if (hasBlockedTerms(file.name || '', true, true)) {
    return {
      safe: false,
      reason: 'Audio blocked automatically: inappropriate filename.',
    };
  }

  let arrayBuf: ArrayBuffer;
  try {
    arrayBuf = await file.arrayBuffer();
  } catch {
    return { safe: false, reason: 'Could not read audio file.' };
  }

  // Scan ID3 / RIFF / Vorbis metadata tags
  const ascii = extractAsciiText(arrayBuf, 180_000, 8_192);
  if (ascii && hasBlockedTerms(ascii, true, true)) {
    return {
      safe: false,
      reason: 'Audio blocked by automatic metadata safety filter.',
    };
  }

  // Decode audio waveform with Web Audio API
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return { safe: false, reason: 'Web Audio analyzer unavailable in this browser.' };
  }

  const audioCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0));
  } catch {
    return {
      safe: false,
      reason: 'Audio file could not be decoded safely.',
    };
  } finally {
    await audioCtx.close().catch(() => {});
  }

  if (decoded.duration < 0.1) {
    return { safe: false, reason: 'Audio clip is too short or empty.' };
  }

  const sampleRate = decoded.sampleRate;
  const totalSamples = decoded.length;
  const chCount = decoded.numberOfChannels;
  const analyzeLen = Math.min(totalSamples, Math.floor(sampleRate * 45));
  const mono = new Float32Array(analyzeLen);
  for (let c = 0; c < chCount; c++) {
    const ch = decoded.getChannelData(c);
    for (let i = 0; i < analyzeLen; i++) {
      mono[i] += ch[i] / chCount;
    }
  }

  let peak = 0;
  let clippedCount = 0;
  let totalSq = 0;
  for (let i = 0; i < analyzeLen; i++) {
    const v = mono[i];
    const absV = Math.abs(v);
    if (absV > peak) peak = absV;
    if (absV >= 0.985) clippedCount++;
    totalSq += v * v;
  }

  if (peak < 0.004) {
    return { safe: false, reason: 'Audio clip is silent or empty.' };
  }

  const avgRms = Math.sqrt(totalSq / analyzeLen);
  const clipRatio = clippedCount / analyzeLen;

  // Frame-by-frame acoustic energy & zero-crossing rate analysis (80ms windows)
  const winSize = Math.max(256, Math.floor(sampleRate * 0.08));
  const winCount = Math.floor(analyzeLen / winSize);
  let extremeLoudWindows = 0;

  let inPulse = false;
  let pulseWindows = 0;
  let pulseZcrSum = 0;
  let silenceWindows = 0;
  let breathyLoopPulses = 0;

  for (let w = 0; w < winCount; w++) {
    const start = w * winSize;
    let sq = 0;
    let zc = 0;
    let prev = mono[start];
    for (let i = 0; i < winSize; i++) {
      const cur = mono[start + i];
      sq += cur * cur;
      if ((cur >= 0 && prev < 0) || (cur < 0 && prev >= 0)) {
        zc++;
      }
      prev = cur;
    }
    const rms = Math.sqrt(sq / winSize);
    const zcr = zc / winSize;

    if (rms > 0.64) extremeLoudWindows++;

    const isVoicedFrame = rms >= 0.065 && zcr >= 0.008 && zcr <= 0.125;
    if (isVoicedFrame) {
      inPulse = true;
      pulseWindows++;
      pulseZcrSum += zcr;
      silenceWindows = 0;
    } else if (rms < 0.038) {
      if (inPulse) {
        // 240ms..1920ms voiced low-ZCR burst ended cleanly
        const avgPulseZcr = pulseWindows > 0 ? pulseZcrSum / pulseWindows : 1;
        if (pulseWindows >= 3 && pulseWindows <= 24 && avgPulseZcr < 0.088) {
          breathyLoopPulses++;
        }
        inPulse = false;
        pulseWindows = 0;
        pulseZcrSum = 0;
      }
      silenceWindows++;
    } else {
      // Unvoiced fricative / noise -> breaks moan pulse detection
      if (silenceWindows > 16) breathyLoopPulses = Math.max(0, breathyLoopPulses - 1);
      inPulse = false;
      pulseWindows = 0;
      pulseZcrSum = 0;
    }
  }

  // Block abusive earrape / extreme clipped screamers
  if ((clipRatio > 0.18 && avgRms > 0.48) || (winCount > 0 && extremeLoudWindows / winCount > 0.45)) {
    return {
      safe: false,
      reason: 'Audio blocked by automatic safety filter (abusive distortion / extreme clipping).',
    };
  }

  // Block repetitive breathy moaning / groaning vocal loops
  const analyzedSec = analyzeLen / sampleRate;
  if (
    analyzedSec >= 2.2 &&
    breathyLoopPulses >= 4 &&
    breathyLoopPulses / analyzedSec >= 0.4 &&
    breathyLoopPulses / analyzedSec <= 1.7
  ) {
    return {
      safe: false,
      reason: 'Audio blocked by automatic safety filter (inappropriate vocal pattern detected).',
    };
  }

  // Keep raw file data URL when it already fits cleanly, otherwise transcode to compact WAV
  try {
    const rawUrl = await readFileAsDataUrl(file);
    if (isSafeAudioUrl(rawUrl).safe && rawUrl.length <= 440_000) {
      return { safe: true, compressedDataUrl: rawUrl, durationSec: decoded.duration };
    }
  } catch {
    // fall back to compact WAV encoding
  }

  const compactWav = encodeWavDataUrl(decoded, 435_000);
  if (!compactWav) {
    return {
      safe: false,
      reason: 'Audio clip is too long — please use a shorter sound under ~15 seconds.',
    };
  }

  return {
    safe: true,
    compressedDataUrl: compactWav,
    durationSec: decoded.duration,
  };
}

export interface ChatPrefs {
  chatFilter: boolean;
  rephraseEnabled: boolean;
  osGifEnabled: boolean;
  osAudioEnabled: boolean;
}

const CHAT_PREFS_KEY = 'dutn_chat_prefs_v1';

export function loadChatPrefs(): ChatPrefs {
  try {
    const raw = window.localStorage.getItem(CHAT_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ChatPrefs>;
      return {
        chatFilter: parsed.chatFilter !== undefined ? Boolean(parsed.chatFilter) : true,
        rephraseEnabled:
          parsed.rephraseEnabled !== undefined ? Boolean(parsed.rephraseEnabled) : true,
        osGifEnabled: parsed.osGifEnabled !== undefined ? Boolean(parsed.osGifEnabled) : true,
        osAudioEnabled: parsed.osAudioEnabled !== undefined ? Boolean(parsed.osAudioEnabled) : true,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    chatFilter: true,
    rephraseEnabled: true,
    osGifEnabled: true,
    osAudioEnabled: true,
  };
}

export function saveChatPrefs(prefs: ChatPrefs): void {
  try {
    window.localStorage.setItem(CHAT_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}
