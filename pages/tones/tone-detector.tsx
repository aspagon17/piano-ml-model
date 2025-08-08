"use client";
import React, { useEffect, useRef, useState } from "react";
import * as Tonal from "tonal";

type ActiveNote = {
  start: number;
  confidence: number;
};

export default function PitchChordDetector() {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [calibrationOffsetHz, setCalibrationOffsetHz] = useState(0);
  const calibrationRef = useRef<number | null>(null); // store last calibration freq
  const activeNotesRef = useRef<Record<string, ActiveNote>>({});
  const sampleRateRef = useRef<number>(44100);

  // Settings
  const FFT_SIZE = 16384; // larger for better frequency resolution
  const SMOOTHING = 0.8;
  const MIN_FREQ = 50;
  const MAX_FREQ = 5000;
  const CHROMA_SMOOTH = 0.2; // smoothing for chroma across frames

  // Start audio + analyzer
  async function start() {
    if (isRunning) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const audioCtx = new AudioContext();
    audioCtxRef.current = audioCtx;
    sampleRateRef.current = audioCtx.sampleRate;

    const source = audioCtx.createMediaStreamSource(stream);
    sourceRef.current = source;

    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    analyser.smoothingTimeConstant = SMOOTHING;
    analyserRef.current = analyser;

    source.connect(analyser);

    setIsRunning(true);
    loop();
  }

  function stop() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    sourceRef.current = null;
    analyserRef.current = null;
    setIsRunning(false);
  }

  // Utility: softmax
  function softmax(arr: Float32Array | number[]) {
    const max = Math.max(...Array.from(arr));
    const exps = Array.from(arr).map((v) => Math.exp((v as number) - max));
    const sum = exps.reduce((a, b) => a + b, 0) || 1;
    return exps.map((e) => e / sum);
  }

  // Autocorrelation pitch detection (returns freq or null)
  function autoCorrelate(buf: Float32Array, sampleRate: number) {
    // Normalize
    let SIZE = buf.length;
    let rms = 0;
    for (let i = 0; i < SIZE; i++) {
      const val = buf[i];
      rms += val * val;
    }
    rms = Math.sqrt(rms / SIZE);
    if (rms < 0.01) return null; // silence

    let r = new Array<number>(SIZE).fill(0);
    for (let lag = 0; lag < SIZE; lag++) {
      let sum = 0;
      for (let i = 0; i < SIZE - lag; i++) {
        sum += buf[i] * buf[i + lag];
      }
      r[lag] = sum;
    }

    let d = 0;
    while (d < SIZE && r[d] > r[d + 1]) d++;
    let maxPos = -1;
    let maxVal = -Infinity;
    for (let i = d; i < SIZE; i++) {
      if (r[i] > maxVal) {
        maxVal = r[i];
        maxPos = i;
      }
    }
    if (maxPos <= 0) return null;
    // parabolic interpolation for better accuracy
    const x1 = r[maxPos - 1];
    const x2 = r[maxPos];
    const x3 = r[maxPos + 1];
    const a = (x1 + x3 - 2 * x2) / 2;
    const b = (x3 - x1) / 2;
    const shift = a ? -b / (2 * a) : 0;
    const trueLag = maxPos + shift;
    const freq = sampleRate / trueLag;
    if (freq < MIN_FREQ || freq > MAX_FREQ) return null;
    return freq;
  }

  // Map FFT bins to chroma (12 bins). Returns Float32Array length 12.
  function computeChroma(freqData: Float32Array, sampleRate: number, fftSize: number) {
    // freqData from analyser.getFloatFrequencyData() is dB (negatives), convert to linear magnitude
    const mags = new Float32Array(freqData.length);
    for (let i = 0; i < freqData.length; i++) {
      // convert dB to linear magnitude
      mags[i] = Math.pow(10, freqData[i] / 20);
    }

    const chroma = new Float32Array(12).fill(0);
    const binCount = freqData.length;
    for (let i = 0; i < binCount; i++) {
      const freq = (i * sampleRate) / (fftSize);
      if (freq < 40 || freq > 5000) continue;
      // MIDI note
      const midi = 69 + 12 * Math.log2(freq / 440);
      const pitchClass = Math.round(midi) % 12;
      if (Number.isFinite(pitchClass) && pitchClass >= 0) {
        chroma[pitchClass] += mags[i];
      }
    }
    // small smoothing and normalization
    const total = chroma.reduce((a, b) => a + b, 0) || 1;
    for (let i = 0; i < 12; i++) chroma[i] /= total;
    return chroma;
  }

  // Keep a rolling chroma for smoothing across frames
  const rollingChromaRef = useRef<Float32Array | null>(null);

  // main loop
  function loop() {
    const analyser = analyserRef.current;
    const audioCtx = audioCtxRef.current;
    if (!analyser || !audioCtx) return;

    const timeDomain = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(timeDomain); // time domain for autocorrelation

    // pitch detection (monophonic)
    const freqDetected = autoCorrelate(timeDomain, audioCtx.sampleRate);
    let correctedFreq = freqDetected ? freqDetected - calibrationOffsetHz : null; // subtract calibration offset

    // map freq -> note
    let monophonicNote: null | { name: string; midi: number; cents: number; freq: number; confidence: number } = null;
    if (correctedFreq) {
      const midiFloat = 69 + 12 * Math.log2(correctedFreq / 440);
      const midi = Math.round(midiFloat);
      const cents = Math.round((midiFloat - midi) * 100);
      const name = Tonal.Note.fromMidi(midi);
      // crude confidence from autocorrelation amplitude (we will approximate using energy)
      const confidence = Math.min(1, Math.abs(correctedFreq) ? 0.8 : 0.0); // placeholder - improved below with clarity if desired
      monophonicNote = { name, midi, cents, freq: correctedFreq, confidence };
    }

    // chroma / chord estimation (polyphonic)
    const freqData = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(freqData);
    const chroma = computeChroma(freqData, audioCtx.sampleRate, analyser.fftSize);
    // rolling smoothing
    if (!rollingChromaRef.current) rollingChromaRef.current = chroma;
    else {
      for (let i = 0; i < 12; i++) {
        rollingChromaRef.current[i] =
          CHROMA_SMOOTH * chroma[i] + (1 - CHROMA_SMOOTH) * rollingChromaRef.current[i];
      }
    }
    const chromaVec = rollingChromaRef.current ?? chroma;
    // apply softmax to chroma vector for probability-like values
    const soft = softmax(chromaVec);

    // convert pitch classes to note names (prefer octave-less pitch class)
    const pitchClassNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    // get top 3 pitch classes
    const softPairs = soft.map((p, idx) => ({ idx, p })).sort((a, b) => b.p - a.p);
    const topClasses = softPairs.slice(0, 4).filter((x) => x.p > 0.02); // threshold to ignore noise

    const now = performance.now();
    const activeNotes = activeNotesRef.current;

    // Build notesDetected array (both monophonic & chroma candidates)
    const notesDetected: string[] = [];

    // Add monophonic detected note first (if present)
    if (monophonicNote && monophonicNote.confidence > 0.02) {
      notesDetected.push(monophonicNote.name);
      // update active notes with confidence
      const key = monophonicNote.name;
      if (!activeNotes[key]) activeNotes[key] = { start: now, confidence: monophonicNote.confidence };
      else activeNotes[key].confidence = monophonicNote.confidence;
    }

    // Add top chroma notes (use pitch class names)
    topClasses.forEach((c) => {
      const name = pitchClassNames[c.idx];
      if (!notesDetected.includes(name)) {
        notesDetected.push(name);
        if (!activeNotes[name]) activeNotes[name] = { start: now, confidence: c.p };
        else activeNotes[name].confidence = c.p;
      }
    });

    // Remove notes no longer present (based on soft probabilities threshold)
    // Any active note not in notesDetected -> consider ended
    for (const noteName of Object.keys(activeNotes)) {
      if (!notesDetected.includes(noteName)) {
        const entry = activeNotes[noteName];
        const durationMs = now - entry.start;
        // log end and duration
        console.log(
          JSON.stringify({
            event: "note_end",
            note: noteName,
            duration_s: +(durationMs / 1000).toFixed(3),
            last_confidence: +entry.confidence.toFixed(3),
            timestamp: new Date().toISOString(),
          })
        );
        delete activeNotes[noteName];
      }
    }

    // For each currently detected note, log or update start if new
    notesDetected.forEach((noteName) => {
      // if just started (we added above), we can log start
      const entry = activeNotes[noteName];
      if (entry && now - entry.start < 200) {
        // within first 200ms treat as start
        console.log(
          JSON.stringify({
            event: "note_start",
            note: noteName,
            confidence: +entry.confidence.toFixed(3),
            timestamp: new Date().toISOString(),
          })
        );
      } else if (entry) {
        // ongoing - log current confidence and rough duration so far
        const durationMs = now - entry.start;
        console.log(
          JSON.stringify({
            event: "note_ongoing",
            note: noteName,
            confidence: +entry.confidence.toFixed(3),
            duration_s: +(durationMs / 1000).toFixed(3),
            timestamp: new Date().toISOString(),
          })
        );
      }
    });

    // Optional: chord naming using tonal: try detect chord from the most likely pitch classes
    // We can attempt to infer chord by mapping pitch classes to their note letters at a chosen octave
    const chordCandidates = topClasses.map((c) => pitchClassNames[c.idx]);
    // try all triads from the top classes (simple heuristic)
    let chordName = null as string | null;
    if (chordCandidates.length >= 2) {
      // pick root as topClasses[0]
      const root = chordCandidates[0];
      // build a triad guesses with common third/fifth
      const guess = [root, chordCandidates[1], chordCandidates[2] ?? chordCandidates[1]];
      const detected = Tonal.Chord.detect(guess);
      if (detected && detected.length > 0) chordName = detected[0];
    }

    if (chordName) {
      console.log(
        JSON.stringify({
          event: "chord_guess",
          chord: chordName,
          pitch_classes: chordCandidates,
          top_probabilities: topClasses.map((c) => ({
            class: pitchClassNames[c.idx],
            p: +c.p.toFixed(3),
          })),
          timestamp: new Date().toISOString(),
        })
      );
    }

    // schedule next frame
    rafRef.current = requestAnimationFrame(loop);
  }

  // calibration: ask user to play a known note (e.g., C4 = 261.6256 Hz or D4 = 293.6648 Hz)
  async function calibrate(referenceFreq = 261.6255653005986 /* C4 */) {
    // sample a short window and compute average detected freq
    const analyser = analyserRef.current;
    const audioCtx = audioCtxRef.current;
    if (!analyser || !audioCtx) {
      alert("Start audio first before calibrating.");
      return;
    }
    const buffer = new Float32Array(analyser.fftSize);
    const sampleRate = audioCtx.sampleRate;
    // capture for ~1 second
    const samples: number[] = [];
    let captures = 0;
    const captureCount = 6;
    while (captures < captureCount) {
      analyser.getFloatTimeDomainData(buffer);
      const f = autoCorrelate(buffer, sampleRate);
      if (f) samples.push(f);
      captures++;
      // small delay
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 120));
    }
    if (samples.length === 0) {
      alert("Couldn't detect a stable calibration pitch. Try again.");
      return;
    }
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    const offsetHz = mean - referenceFreq;
    setCalibrationOffsetHz(offsetHz);
    calibrationRef.current = mean;
    console.log(
      JSON.stringify({
        event: "calibration_done",
        detected_mean_hz: +mean.toFixed(3),
        reference_hz: referenceFreq,
        offset_hz: +offsetHz.toFixed(3),
        timestamp: new Date().toISOString(),
      })
    );
    alert(
      `Calibration OK — detected ${mean.toFixed(1)} Hz (ref ${referenceFreq} Hz). Offset saved: ${offsetHz.toFixed(
        2
      )} Hz`
    );
  }

  // cleanup on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="p-4 border rounded-md">
      <h3 className="text-lg font-semibold mb-2">Pitch & Chord Detector</h3>
      <p className="text-sm mb-2">Logs notes / confidences / durations to console in real time.</p>
      <div className="flex gap-2 mb-3">
        <button
          className="px-3 py-1 rounded bg-blue-600 text-white"
          onClick={() => {
            if (!isRunning) start().catch((e) => alert(String(e)));
            else stop();
          }}
        >
          {isRunning ? "Stop" : "Start"}
        </button>

        <button
          className="px-3 py-1 rounded bg-green-600 text-white"
          onClick={() => calibrate(261.6255653005986)}
        >
          Calibrate (Play C4)
        </button>

        <button
          className="px-3 py-1 rounded bg-yellow-600 text-black"
          onClick={() => calibrate(293.6647679174076)}
        >
          Calibrate (Play D4)
        </button>
      </div>

      <div className="text-sm">
        <div>Calibration offset (Hz): {calibrationOffsetHz ? calibrationOffsetHz.toFixed(3) : "0.000"}</div>
        <div>
          Note: open the browser console to see structured logs like <code>note_start</code>, <code>note_ongoing</code>,{" "}
          <code>note_end</code>, and <code>chord_guess</code>.
        </div>
      </div>
    </div>
  );
}
