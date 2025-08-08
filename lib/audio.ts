// lib/audio.ts
export async function getMicStream(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, video: false });
}

// Downsample Float32 PCM from context.sampleRate -> 16k
export function downsampleTo16k(input: Float32Array, inSampleRate: number): Float32Array {
  const outRate = 16000;
  if (inSampleRate === outRate) return input;
  const ratio = inSampleRate / outRate;
  const outLen = Math.floor(input.length / ratio);
  const out = new Float32Array(outLen);
  let pos = 0;
  for (let i = 0; i < outLen; i++) {
    const nextPos = Math.round((i + 1) * ratio);
    let sum = 0;
    let count = 0;
    for (; pos < nextPos && pos < input.length; pos++, count++) sum += input[pos];
    out[i] = count ? sum / count : 0;
  }
  return out;
}

export function rms(buf: Float32Array): number {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / buf.length);
}
