// lib/crepe.ts
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-webgl';
import { freqToMidi, midiToNoteName, noteToFreq } from './pitch-utils';


export type PitchFrame = {
  hz: number | null;            // null when silence
  confidence: number;           // softmax peak (0..1)
  midi: number | null;
};

export type Calib = { centsOffset: number }; // from "seed" step

// CREPE’s TFJS model expects a framed spectrogram-like input. This approximation
// works well in practice: 1024-sample Hann window at 16 kHz, magnitude RFFT, log1p.
const FRAME_SIZE = 1024;
const HOP_SIZE = 160; // 10 ms hop at 16k
const SILENCE_RMS = 0.01; // tweak in UI if needed
const CONF_GATE = 0.4;    // below this we call it "silence/unvoiced"

let model: tf.GraphModel | null = null;

export async function loadCrepeModel(url = '/models/crepe/model.json') {
  if (!model) {
    await tf.setBackend('webgl'); // or 'wasm' if you prefer
    await tf.ready();
    model = await tf.loadGraphModel(url);
  }
  return model!;
}

// naive Hann
function hann(n: number): Float32Array {
  const w = new Float32Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
  return w;
}
const HANN = hann(FRAME_SIZE);

// Map CREPE 360-bin softmax to frequency range ~32.7–1975.5 Hz (C1–B6) — standard for CREPE.
// Bin → frequency: f = 10 * 2^(b/48) per the paper; but a common setting is 360 bins over 6 octaves.
// We’ll use the canonical mapping b∈[0..359]:
function binToHz(bin: number): number {
  return 10 * Math.pow(2, bin / 48); // ≈ 32.7 Hz at ~bin 75; covers speech+instruments
}

// Frequency → MIDI
function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(hz / 440);
}

export function midiToNote(midi: number, centsOffset = 0): string {
  const tuned = midi + centsOffset / 100;
  return midiToNoteName(Math.round(tuned)) ?? `midi:${tuned.toFixed(2)}`;
}

export function seedTuning(expectedNote: 'C4' | 'D4', observedHz: number): Calib {
  const expectedHz = noteToFreq(expectedNote);
  if (!expectedHz) return { centsOffset: 0 };
  const cents = 1200 * Math.log2(observedHz / expectedHz);
  return { centsOffset: -cents };
}

// Core: take one 1024-sample frame (16k), produce pitch/conf
export function inferFrame(frame16k: Float32Array, calib?: Calib): PitchFrame {
  // silence check
  const energy = frame16k.length ? frame16k : new Float32Array(FRAME_SIZE);
  const level = (energy as Float32Array).reduce((a, b) => a + b * b, 0) / FRAME_SIZE;
  const isVeryQuiet = Math.sqrt(level) < SILENCE_RMS;

  // window + rfft mag
  const windowed = new Float32Array(FRAME_SIZE);
  for (let i = 0; i < FRAME_SIZE; i++) windowed[i] = (frame16k[i] || 0) * HANN[i];

  const pred = tf.tidy(() => {
    const x = tf.tensor1d(windowed);
    const X = tf.spectral.rfft(x);   // ✅
    const mag = tf.abs(X);                       // magnitude
    const spec = tf.log1p(mag).expandDims(0).expandDims(-1); // [1, 513, 1]
    // Many converted CREPE graphs accept a 1D “features” tensor and stack internally.
    return (model as tf.GraphModel).execute(spec) as tf.Tensor; // logits [1, 360]
  });

  // softmax + argmax
  const logits = pred.dataSync(); // Float32Array length 360
  pred.dispose();

  // compute softmax safely
  const maxLogit = Math.max(...logits);
  let sum = 0;
  const exps = new Float32Array(logits.length);
  for (let i = 0; i < logits.length; i++) {
    const e = Math.exp(logits[i] - maxLogit);
    exps[i] = e; sum += e;
  }
  let best = 0, bestP = 0;
  for (let i = 0; i < exps.length; i++) {
    const p = exps[i] / sum;
    if (p > bestP) { bestP = p; best = i; }
  }

  const hz = binToHz(best);
  const midi = hzToMidi(hz);

  const isSilence = isVeryQuiet || bestP < CONF_GATE;
  const centsOffset = calib?.centsOffset ?? 0;

  return {
    hz: isSilence ? null : hz,
    confidence: isSilence ? 1 - Math.max(bestP, 0) : bestP,
    midi: isSilence ? null : midi + centsOffset / 100,
  };
}
