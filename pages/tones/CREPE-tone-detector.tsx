// "use client";

// import React, { useEffect, useRef, useState } from "react";
// import * as Tone from "tonal"; // tonal default import style
// // @ts-ignore - package may not have perfect types
// import * as pitchDetection from "@tensorflow-models/pitch-detection";
// import * as tf from "@tensorflow/tfjs-core";
// import "@tensorflow/tfjs-backend-webgl";

// type ActiveNote = {
//   start: number;
//   confidence: number;
// };

// export default function CREPEPitchDetector() {
//   const audioCtxRef = useRef<AudioContext | null>(null);
//   const analyserRef = useRef<AnalyserNode | null>(null);
//   const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
//   const detectorRef = useRef<any>(null); // model detector (CREPE)
//   const rafRef = useRef<number | null>(null);
//   const [isRunning, setIsRunning] = useState(false);

//   // calibration offset in Hz (detected - reference)
//   const [calibrationOffsetHz, setCalibrationOffsetHz] = useState(0);
//   const activeNotesRef = useRef<Record<string, ActiveNote>>({});

//   // settings
//   const FFT_SIZE = 16384;
//   const MIN_FREQ = 50;
//   const MAX_FREQ = 5000;
//   const SILENCE_CONFIDENCE_THRESHOLD = 0.28; // adjust: below this -> treat as silence
//   const NOTE_ON_THRESHOLD = 0.20; // treat new note as started if confidence above
//   const DEBOUNCE_MS = 120; // debounce note end

//   // Typical CREPE hosted model URL used by tfjs examples
//   const CREPE_URL =
//     "https://storage.googleapis.com/tfjs-models/tfjs/crepe/v1/model.json";

//   async function start() {
//     if (isRunning) return;
//     // ensure backend initialized
//     await tf.ready();
//     try {
//       await tf.setBackend("webgl");
//     } catch (e) {
//       // fallback: keep default
//       console.warn("tf backend webgl not available, using default.", e);
//     }

//     const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
//     const audioCtx = new AudioContext();
//     audioCtxRef.current = audioCtx;

//     const source = audioCtx.createMediaStreamSource(stream);
//     sourceRef.current = source;

//     const analyser = audioCtx.createAnalyser();
//     analyser.fftSize = FFT_SIZE;
//     analyser.smoothingTimeConstant = 0.8;
//     analyserRef.current = analyser;
//     source.connect(analyser);

//     setIsRunning(true);

//     // Load CREPE detector
//     // API from @tensorflow-models/pitch-detection typically:
//     // pitchDetection.createDetector(modelUrl, sampleRate) or
//     // pitchDetection.createPitchDetector(modelUrl, sampleRate)
//     // We'll try createDetector first and fallback if needed.
//     try {
//       if (!detectorRef.current) {
//         // @ts-ignore
//         if (typeof pitchDetection.createDetector === "function") {
//           // Typical modern API: createDetector(modelUrl, sampleRate)
//           detectorRef.current = await pitchDetection.createDetector(CREPE_URL, {
//             sampleRate: audioCtx.sampleRate,
//           });
//         } else if (typeof pitchDetection.createPitchDetector === "function") {
//           // older variants
//           // @ts-ignore
//           detectorRef.current = await pitchDetection.createPitchDetector(
//             CREPE_URL,
//             audioCtx.sampleRate
//           );
//         } else {
//           // fallback: try generic loadModel (some versions expose load instead)
//           // @ts-ignore
//           const model = await pitchDetection.load(CREPE_URL);
//           // some packages provide a wrapper factory
//           // @ts-ignore
//           detectorRef.current = await pitchDetection.createDetectorFromModel(model, {
//             sampleRate: audioCtx.sampleRate,
//           });
//         }
//       }
//     } catch (err) {
//       console.error("Could not load pitch-detection model automatically:", err);
//       alert(
//         "Failed to load CREPE model. Check console. You may need to serve the model locally or check package versions."
//       );
//       // still continue but no detector -> fall back to analyser-only chroma
//     }

//     loop();
//   }

//   function stop() {
//     if (rafRef.current) cancelAnimationFrame(rafRef.current);
//     if (audioCtxRef.current) {
//       audioCtxRef.current.close().catch(() => {});
//       audioCtxRef.current = null;
//     }
//     sourceRef.current = null;
//     analyserRef.current = null;
//     detectorRef.current = null;
//     setIsRunning(false);
//     activeNotesRef.current = {};
//   }

//   // softmax helper
//   function softmax(arr: number[]) {
//     const max = Math.max(...arr);
//     const exps = arr.map((v) => Math.exp(v - max));
//     const sum = exps.reduce((a, b) => a + b, 0) || 1;
//     return exps.map((e) => e / sum);
//   }

//   // compute chroma from analyser frequency data
//   function computeChroma(freqData: Float32Array, sampleRate: number, fftSize: number) {
//     const mags = new Float32Array(freqData.length);
//     for (let i = 0; i < freqData.length; i++) {
//       mags[i] = Math.pow(10, freqData[i] / 20);
//     }
//     const chroma = new Float32Array(12).fill(0);
//     const binCount = freqData.length;
//     for (let i = 0; i < binCount; i++) {
//       const freq = (i * sampleRate) / fftSize;
//       if (freq < 40 || freq > 5000) continue;
//       const midi = 69 + 12 * Math.log2(freq / 440);
//       const pitchClass = ((Math.round(midi) % 12) + 12) % 12;
//       chroma[pitchClass] += mags[i];
//     }
//     const total = chroma.reduce((a, b) => a + b, 0) || 1;
//     for (let i = 0; i < 12; i++) chroma[i] /= total;
//     return chroma;
//   }

//   // main loop: uses CREPE detector if available, otherwise just chroma
//   async function loop() {
//     const analyser = analyserRef.current;
//     const audioCtx = audioCtxRef.current;
//     if (!analyser || !audioCtx) return;

//     // Chromagram
//     const freqData = new Float32Array(analyser.frequencyBinCount);
//     analyser.getFloatFrequencyData(freqData);
//     const chromaVec = computeChroma(freqData, audioCtx.sampleRate, analyser.fftSize);
//     const soft = softmax(Array.from(chromaVec));

//     // Top pitch classes
//     const pitchClassNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
//     const softPairs = soft.map((p, idx) => ({ idx, p })).sort((a, b) => b.p - a.p);
//     const topClasses = softPairs.slice(0, 4).filter((x) => x.p > 0.02);

//     // Run CREPE detector if loaded
//     let pitchResult:
//       | { frequency: number; probability?: number }
//       | null = null;
//     if (detectorRef.current && typeof detectorRef.current.estimatePitch === "function") {
//       // some versions expose estimatePitch(buffer) or predict/estimate
//       try {
//         // Newer API: detector.estimatePitch() returns {frequency, probability}
//         // Some versions require passing a Float32Array audio buffer; if so you'd use buffer from analyser.getFloatTimeDomainData.
//         // We'll attempt a few possible method names for compatibility.
//         if (detectorRef.current.estimatePitch) {
//           // If estimatePitch takes no args, call it
//           // @ts-ignore
//           const maybe = await detectorRef.current.estimatePitch();
//           if (maybe && maybe.frequency) {
//             pitchResult = { frequency: maybe.frequency, probability: maybe.probability ?? maybe.confidence ?? 1 };
//           }
//         } else if (detectorRef.current.predict) {
//           const maybe = await detectorRef.current.predict();
//           if (maybe && (maybe.frequency || maybe.freq)) {
//             // adapt to keys
//             // @ts-ignore
//             pitchResult = { frequency: maybe.frequency ?? maybe.freq, probability: maybe.probability ?? maybe.confidence ?? 1 };
//           }
//         } else if (detectorRef.current.getPitch) {
//           // ml5-style
//           // @ts-ignore
//           const freq = await new Promise<number | null>((resolve) =>
//             // some wrappers use callback
//             // @ts-ignore
//             detectorRef.current.getPitch((err: any, f: number) => {
//               if (err) return resolve(null);
//               resolve(f);
//             })
//           );
//           if (freq) pitchResult = { frequency: freq, probability: 1 };
//         }
//       } catch (err) {
//         // If any API throws, ignore and continue with chroma only
//         console.warn("pitch detector call error:", err);
//       }
//     }

//     const now = performance.now();
//     const activeNotes = activeNotesRef.current;
//     const notesDetected: string[] = [];

//     // If pitchResult present and above confidence threshold, map to note
//     if (pitchResult && pitchResult.frequency && pitchResult.probability !== undefined) {
//       const freqCorrected = pitchResult.frequency - calibrationOffsetHz;
//       if (freqCorrected >= MIN_FREQ && freqCorrected <= MAX_FREQ) {
//         const midiFloat = 69 + 12 * Math.log2(freqCorrected / 440);
//         const midi = Math.round(midiFloat);
//         const noteName = Tone.Note.fromMidi(midi);
//         const confidence = Math.max(0, Math.min(1, pitchResult.probability));
//         const isSilence = confidence < SILENCE_CONFIDENCE_THRESHOLD;

//         if (!isSilence) {
//           // note on
//           notesDetected.push(noteName);
//           if (!activeNotes[noteName]) {
//             activeNotes[noteName] = { start: now, confidence };
//             console.log(
//               JSON.stringify({
//                 event: "note_start",
//                 source: "crepe",
//                 note: noteName,
//                 freq: +freqCorrected.toFixed(3),
//                 confidence: +confidence.toFixed(3),
//                 timestamp: new Date().toISOString(),
//               })
//             );
//           } else {
//             // update confidence
//             activeNotes[noteName].confidence = confidence;
//             console.log(
//               JSON.stringify({
//                 event: "note_ongoing",
//                 source: "crepe",
//                 note: noteName,
//                 freq: +freqCorrected.toFixed(3),
//                 confidence: +confidence.toFixed(3),
//                 duration_s: +((now - activeNotes[noteName].start) / 1000).toFixed(3),
//                 timestamp: new Date().toISOString(),
//               })
//             );
//           }
//         } else {
//           // low confidence => treat as silence (do nothing now, the cleanup below will end notes)
//         }
//       }
//     }

//     // Add chroma candidates (pitch-class level) with their probabilistic weights
//     topClasses.forEach((c) => {
//       const name = pitchClassNames[c.idx];
//       // use chroma probability as confidence
//       if (!notesDetected.includes(name) && c.p > 0.02) {
//         notesDetected.push(name);
//         if (!activeNotes[name]) {
//           activeNotes[name] = { start: now, confidence: c.p };
//           console.log(
//             JSON.stringify({
//               event: "note_start",
//               source: "chroma",
//               note: name,
//               confidence: +c.p.toFixed(3),
//               timestamp: new Date().toISOString(),
//             })
//           );
//         } else {
//           activeNotes[name].confidence = c.p;
//           console.log(
//             JSON.stringify({
//               event: "note_ongoing",
//               source: "chroma",
//               note: name,
//               confidence: +c.p.toFixed(3),
//               duration_s: +((now - activeNotes[name].start) / 1000).toFixed(3),
//               timestamp: new Date().toISOString(),
//             })
//           );
//         }
//       }
//     });

//     // End notes not seen in this frame after debounce
//     for (const noteName of Object.keys(activeNotes)) {
//       if (!notesDetected.includes(noteName)) {
//         const entry = activeNotes[noteName];
//         const elapsed = now - entry.start;
//         // if it has been active but not present now, debounce a short time before ending
//         if (elapsed > DEBOUNCE_MS) {
//           const durationS = +(elapsed / 1000).toFixed(3);
//           console.log(
//             JSON.stringify({
//               event: "note_end",
//               note: noteName,
//               duration_s: durationS,
//               last_confidence: +entry.confidence.toFixed(3),
//               timestamp: new Date().toISOString(),
//             })
//           );
//           delete activeNotes[noteName];
//         }
//       }
//     }

//     // Simple chord heuristics: try to detect a chord name from top pitch classes
//     const chordCandidates = topClasses.map((c) => pitchClassNames[c.idx]);
//     let chordName: string | null = null;
//     if (chordCandidates.length >= 2) {
//       // place pitch classes into assumed octave and attempt detection (tonal.Chord.detect expects full notes)
//       const guessNotes = chordCandidates.map((pc, i) => `${pc}${4 + (i % 2)}`); // e.g. C4, E4, G4
//       const detected = Tone.Chord.detect(guessNotes);
//       if (detected && detected.length > 0) chordName = detected[0];
//     }
//     if (chordName) {
//       console.log(
//         JSON.stringify({
//           event: "chord_guess",
//           chord: chordName,
//           pitch_classes: chordCandidates,
//           top_probabilities: topClasses.map((c) => ({ class: pitchClassNames[c.idx], p: +c.p.toFixed(3) })),
//           timestamp: new Date().toISOString(),
//         })
//       );
//     }

//     rafRef.current = requestAnimationFrame(loop);
//   }

//   async function calibrate(referenceFreq = 261.6255653005986 /* C4 */) {
//     const analyser = analyserRef.current;
//     const audioCtx = audioCtxRef.current;
//     if (!analyser || !audioCtx) {
//       alert("Start audio first before calibrating.");
//       return;
//     }

//     const samples: number[] = [];
//     const buff = new Float32Array(analyser.fftSize);
//     const rounds = 6;
//     for (let i = 0; i < rounds; i++) {
//       // If detector supports a get/estimate that uses current audio input we call it
//       if (detectorRef.current && typeof detectorRef.current.estimatePitch === "function") {
//         try {
//           // @ts-ignore
//           const maybe = await detectorRef.current.estimatePitch();
//           if (maybe && maybe.frequency) samples.push(maybe.frequency);
//         } catch (_e) {
//           // continue
//         }
//       } else {
//         // fallback: do autocorrelation on time domain
//         analyser.getFloatTimeDomainData(buff);
//         const f = autoCorrelate(buff, audioCtx.sampleRate);
//         if (f) samples.push(f);
//       }
//       // short pause
//       // eslint-disable-next-line no-await-in-loop
//       await new Promise((r) => setTimeout(r, 120));
//     }

//     if (samples.length === 0) {
//       alert("Couldn't detect a stable calibration pitch. Try again.");
//       return;
//     }
//     const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
//     const offsetHz = mean - referenceFreq;
//     setCalibrationOffsetHz(offsetHz);
//     console.log({
//       event: "calibration_done",
//       detected_mean_hz: mean,
//       reference_hz: referenceFreq,
//       offset_hz: offsetHz,
//       timestamp: new Date().toISOString(),
//     });
//     alert(`Calibration done — detected ${mean.toFixed(1)}Hz (ref ${referenceFreq}Hz). Offset saved ${offsetHz.toFixed(2)}Hz`);
//   }

//   // fallback autocorrelation (used only for calibration fallback)
//   function autoCorrelate(buf: Float32Array, sampleRate: number) {
//     const SIZE = buf.length;
//     let rms = 0;
//     for (let i = 0; i < SIZE; i++) rms += buf[i] * buf[i];
//     rms = Math.sqrt(rms / SIZE);
//     if (rms < 0.01) return null;

//     const r = new Array<number>(SIZE).fill(0);
//     for (let lag = 0; lag < SIZE; lag++) {
//       let sum = 0;
//       for (let i = 0; i < SIZE - lag; i++) sum += buf[i] * buf[i + lag];
//       r[lag] = sum;
//     }
//     let d = 0;
//     while (d < SIZE && r[d] > r[d + 1]) d++;
//     let maxPos = -1;
//     let maxVal = -Infinity;
//     for (let i = d; i < SIZE; i++) {
//       if (r[i] > maxVal) {
//         maxVal = r[i];
//         maxPos = i;
//       }
//     }
//     if (maxPos <= 0) return null;
//     const x1 = r[maxPos - 1];
//     const x2 = r[maxPos];
//     const x3 = r[maxPos + 1];
//     const a = (x1 + x3 - 2 * x2) / 2;
//     const b = (x3 - x1) / 2;
//     const shift = a ? -b / (2 * a) : 0;
//     const trueLag = maxPos + shift;
//     const freq = sampleRate / trueLag;
//     if (!Number.isFinite(freq)) return null;
//     return freq;
//   }

//   // cleanup
//   useEffect(() => {
//     return () => {
//       if (rafRef.current) cancelAnimationFrame(rafRef.current);
//       if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {});
//     };
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, []);

//   return (
//     <div className="p-4 border rounded-md">
//       <h3 className="text-lg font-semibold mb-2">CREPE (ML) Pitch Detector</h3>
//       <p className="text-sm mb-2">
//         Uses CREPE via tfjs pitch-detection. Console logs events: <code>note_start</code>, <code>note_ongoing</code>, <code>note_end</code>, <code>chord_guess</code>.
//       </p>
//       <div className="flex gap-2 mb-3">
//         <button
//           className="px-3 py-1 rounded bg-blue-600 text-white"
//           onClick={() => {
//             if (!isRunning) start().catch((e) => {
//               console.error(e);
//               alert(String(e));
//             });
//             else stop();
//           }}
//         >
//           {isRunning ? "Stop" : "Start"}
//         </button>

//         <button
//           className="px-3 py-1 rounded bg-green-600 text-white"
//           onClick={() => calibrate(261.6255653005986)}
//         >
//           Calibrate (Play C4)
//         </button>

//         <button
//           className="px-3 py-1 rounded bg-yellow-600 text-black"
//           onClick={() => calibrate(293.6647679174076)}
//         >
//           Calibrate (Play D4)
//         </button>
//       </div>

//       <div className="text-sm">
//         <div>Calibration offset (Hz): {calibrationOffsetHz ? calibrationOffsetHz.toFixed(3) : "0.000"}</div>
//         <div>Silence threshold (confidence): {SILENCE_CONFIDENCE_THRESHOLD}</div>
//         <div>Open the browser console to see events with confidences and durations.</div>
//       </div>
//     </div>
//   );
// }
