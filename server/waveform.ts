import fs from "node:fs";

/**
 * Peak waveform extraction from canonical 16-bit PCM WAV files.
 * Produces a compact array (0..1) suitable for a canvas strip.
 */
export function waveformFromWav(file: string, buckets = 1400): number[] {
  let buffer: Buffer;
  try {
    buffer = fs.readFileSync(file);
  } catch {
    return [];
  }
  if (buffer.length < 44 || buffer.toString("ascii", 0, 4) !== "RIFF") return [];

  let offset = 12;
  let channels = 1;
  let sampleRate = 48000;
  let bits = 16;
  let dataOffset = -1;
  let dataLength = 0;

  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    if (id === "fmt ") {
      channels = buffer.readUInt16LE(offset + 10);
      sampleRate = buffer.readUInt32LE(offset + 12);
      bits = buffer.readUInt16LE(offset + 22);
    } else if (id === "data") {
      dataOffset = offset + 8;
      dataLength = Math.min(size, buffer.length - dataOffset);
      break;
    }
    offset += 8 + size + (size % 2);
  }

  if (dataOffset < 0 || bits !== 16) return [];
  const bytesPerSample = 2 * channels;
  const totalSamples = Math.floor(dataLength / bytesPerSample);
  if (totalSamples <= 0) return [];

  const step = Math.max(1, Math.floor(totalSamples / buckets));
  const values: number[] = [];
  for (let bucket = 0; bucket < buckets; bucket += 1) {
    const start = bucket * step;
    if (start >= totalSamples) break;
    const end = Math.min(totalSamples, start + step);
    let peak = 0;
    for (let sample = start; sample < end; sample += 1) {
      const value = Math.abs(buffer.readInt16LE(dataOffset + sample * bytesPerSample));
      if (value > peak) peak = value;
    }
    values.push(Math.round(Math.pow(peak / 32768, 0.72) * 1000) / 1000);
  }

  // Normalise so quiet recordings still read well in the timeline.
  const max = Math.max(...values, 0);
  if (max > 0) {
    return values.map((value) => Math.round((value / max) * 1000) / 1000);
  }
  return values;
}

export function wavDurationMs(file: string): number {
  const buffer = fs.readFileSync(file);
  let offset = 12;
  let byteRate = 48000 * 2;
  let dataLength = 0;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    if (id === "fmt ") byteRate = buffer.readUInt32LE(offset + 16);
    if (id === "data") {
      dataLength = size;
      break;
    }
    offset += 8 + size + (size % 2);
  }
  return byteRate > 0 ? Math.round((dataLength / byteRate) * 1000) : 0;
}

export const SAMPLE_RATE = 48000;
