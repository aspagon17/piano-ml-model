// pitch-utils.ts
export function freqToMidi(f: number) { return 69 + 12 * Math.log2(f / 440); }

const NAMES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
export function midiToNoteName(m: number) {
  const n = Math.round(m);
  const name = NAMES[(n % 12 + 12) % 12];
  const oct = Math.floor(n / 12) - 1;
  return `${name}${oct}`;
}

export function midiToFreq(m: number) { return 440 * Math.pow(2, (m - 69) / 12); }

const N2S = { 'C':0,'C#':1,'Db':1,'D':2,'D#':3,'Eb':3,'E':4,'F':5,'F#':6,'Gb':6,'G':7,'G#':8,'Ab':8,'A':9,'A#':10,'Bb':10,'B':11 };
export function noteToMidi(note: string): number | null {
  const m = note.match(/^([A-Ga-g])([#b]?)(-?\d+)$/);
  if (!m) return null;
  const name = (m[1].toUpperCase() + m[2]) as keyof typeof N2S;
  const octave = parseInt(m[3], 10);
  if (!(name in N2S)) return null;
  return 12 * (octave + 1) + N2S[name];
}
export function noteToFreq(note: string): number | null {
  const m = noteToMidi(note);
  return m == null ? null : midiToFreq(m);
}