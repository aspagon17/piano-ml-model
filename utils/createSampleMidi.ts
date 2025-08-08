// Simple MIDI file creator for sample songs
// This creates basic MIDI files in binary format

export interface SimpleNote {
  note: number
  startBeat: number
  duration: number
  velocity?: number
}

export interface SimpleSong {
  title: string
  bpm: number
  notes: SimpleNote[]
}

// Sample songs data
export const sampleSongs: SimpleSong[] = [
  {
    title: "Mary Had a Little Lamb",
    bpm: 120,
    notes: [
      // E D C D E E E
      { note: 64, startBeat: 0, duration: 1 }, // E
      { note: 62, startBeat: 1, duration: 1 }, // D
      { note: 60, startBeat: 2, duration: 1 }, // C
      { note: 62, startBeat: 3, duration: 1 }, // D
      { note: 64, startBeat: 4, duration: 1 }, // E
      { note: 64, startBeat: 5, duration: 1 }, // E
      { note: 64, startBeat: 6, duration: 2 }, // E (longer)
      // D D D
      { note: 62, startBeat: 8, duration: 1 }, // D
      { note: 62, startBeat: 9, duration: 1 }, // D
      { note: 62, startBeat: 10, duration: 2 }, // D (longer)
      // E G G
      { note: 64, startBeat: 12, duration: 1 }, // E
      { note: 67, startBeat: 13, duration: 1 }, // G
      { note: 67, startBeat: 14, duration: 2 }, // G (longer)
    ]
  },
  {
    title: "Twinkle Twinkle Little Star",
    bpm: 100,
    notes: [
      // C C G G A A G
      { note: 60, startBeat: 0, duration: 1 }, // C
      { note: 60, startBeat: 1, duration: 1 }, // C
      { note: 67, startBeat: 2, duration: 1 }, // G
      { note: 67, startBeat: 3, duration: 1 }, // G
      { note: 69, startBeat: 4, duration: 1 }, // A
      { note: 69, startBeat: 5, duration: 1 }, // A
      { note: 67, startBeat: 6, duration: 2 }, // G (longer)
      // F F E E D D C
      { note: 65, startBeat: 8, duration: 1 }, // F
      { note: 65, startBeat: 9, duration: 1 }, // F
      { note: 64, startBeat: 10, duration: 1 }, // E
      { note: 64, startBeat: 11, duration: 1 }, // E
      { note: 62, startBeat: 12, duration: 1 }, // D
      { note: 62, startBeat: 13, duration: 1 }, // D
      { note: 60, startBeat: 14, duration: 2 }, // C (longer)
    ]
  },
  {
    title: "Happy Birthday",
    bpm: 120,
    notes: [
      // C C D C F E
      { note: 60, startBeat: 0, duration: 0.75 }, // C
      { note: 60, startBeat: 0.75, duration: 0.25 }, // C
      { note: 62, startBeat: 1, duration: 1 }, // D
      { note: 60, startBeat: 2, duration: 1 }, // C
      { note: 65, startBeat: 3, duration: 1 }, // F
      { note: 64, startBeat: 4, duration: 2 }, // E (longer)
      // C C D C G F
      { note: 60, startBeat: 6, duration: 0.75 }, // C
      { note: 60, startBeat: 6.75, duration: 0.25 }, // C
      { note: 62, startBeat: 7, duration: 1 }, // D
      { note: 60, startBeat: 8, duration: 1 }, // C
      { note: 67, startBeat: 9, duration: 1 }, // G
      { note: 65, startBeat: 10, duration: 2 }, // F (longer)
    ]
  },
  {
    title: "C Major Scale",
    bpm: 100,
    notes: [
      { note: 60, startBeat: 0, duration: 1 }, // C
      { note: 62, startBeat: 1, duration: 1 }, // D
      { note: 64, startBeat: 2, duration: 1 }, // E
      { note: 65, startBeat: 3, duration: 1 }, // F
      { note: 67, startBeat: 4, duration: 1 }, // G
      { note: 69, startBeat: 5, duration: 1 }, // A
      { note: 71, startBeat: 6, duration: 1 }, // B
      { note: 72, startBeat: 7, duration: 2 }, // C (octave)
    ]
  },
  {
    title: "Ode to Joy (Simple)",
    bpm: 120,
    notes: [
      // E E F G G F E D C C D E E D D
      { note: 64, startBeat: 0, duration: 1 }, // E
      { note: 64, startBeat: 1, duration: 1 }, // E
      { note: 65, startBeat: 2, duration: 1 }, // F
      { note: 67, startBeat: 3, duration: 1 }, // G
      { note: 67, startBeat: 4, duration: 1 }, // G
      { note: 65, startBeat: 5, duration: 1 }, // F
      { note: 64, startBeat: 6, duration: 1 }, // E
      { note: 62, startBeat: 7, duration: 1 }, // D
      { note: 60, startBeat: 8, duration: 1 }, // C
      { note: 60, startBeat: 9, duration: 1 }, // C
      { note: 62, startBeat: 10, duration: 1 }, // D
      { note: 64, startBeat: 11, duration: 1 }, // E
      { note: 64, startBeat: 12, duration: 1.5 }, // E
      { note: 62, startBeat: 13.5, duration: 0.5 }, // D
      { note: 62, startBeat: 14, duration: 2 }, // D (longer)
    ]
  }
]

// Simple MIDI file generator
export function createMidiFile(song: SimpleSong): Uint8Array {
  // This is a simplified MIDI file generator
  // For a production app, you'd want to use a proper MIDI library
  const ticksPerBeat = 480
  const microsecondsPerBeat = Math.round(60000000 / song.bpm)
  
  const header = new Uint8Array([
    // MIDI Header
    0x4D, 0x54, 0x68, 0x64, // "MThd"
    0x00, 0x00, 0x00, 0x06, // Header length
    0x00, 0x00, // Format 0
    0x00, 0x01, // 1 track
    (ticksPerBeat >> 8) & 0xFF, ticksPerBeat & 0xFF, // Ticks per quarter note
  ])
  
  // Track header
  const trackHeader = new Uint8Array([
    0x4D, 0x54, 0x72, 0x6B, // "MTrk"
  ])
  
  // Track events
  const events: number[] = []
  
  // Tempo event
  events.push(
    0x00, // Delta time
    0xFF, 0x51, 0x03, // Set tempo meta event
    (microsecondsPerBeat >> 16) & 0xFF,
    (microsecondsPerBeat >> 8) & 0xFF,
    microsecondsPerBeat & 0xFF
  )
  
  // Convert notes to MIDI events
  let lastTick = 0
  
  // Sort notes by start time
  const sortedNotes = [...song.notes].sort((a, b) => a.startBeat - b.startBeat)
  
  // Note on/off events
  const noteEvents: Array<{tick: number, type: 'on' | 'off', note: number, velocity: number}> = []
  
  sortedNotes.forEach(note => {
    const startTick = Math.round(note.startBeat * ticksPerBeat)
    const endTick = Math.round((note.startBeat + note.duration) * ticksPerBeat)
    const velocity = note.velocity || 64
    
    noteEvents.push({
      tick: startTick,
      type: 'on',
      note: note.note,
      velocity
    })
    
    noteEvents.push({
      tick: endTick,
      type: 'off',
      note: note.note,
      velocity: 0
    })
  })
  
  // Sort all events by tick
  noteEvents.sort((a, b) => a.tick - b.tick)
  
  // Add events to track
  noteEvents.forEach(event => {
    const deltaTime = event.tick - lastTick
    lastTick = event.tick
    
    // Variable length quantity for delta time
    if (deltaTime < 128) {
      events.push(deltaTime)
    } else {
      // Simplified - only handle up to 16383
      events.push(0x80 | ((deltaTime >> 7) & 0x7F), deltaTime & 0x7F)
    }
    
    if (event.type === 'on') {
      events.push(0x90, event.note, event.velocity) // Note on
    } else {
      events.push(0x80, event.note, event.velocity) // Note off
    }
  })
  
  // End of track
  events.push(0x00, 0xFF, 0x2F, 0x00)
  
  // Create track with length
  const trackLength = events.length
  const trackWithHeader = new Uint8Array(8 + trackLength)
  trackWithHeader.set(trackHeader, 0)
  trackWithHeader[4] = (trackLength >> 24) & 0xFF
  trackWithHeader[5] = (trackLength >> 16) & 0xFF
  trackWithHeader[6] = (trackLength >> 8) & 0xFF
  trackWithHeader[7] = trackLength & 0xFF
  trackWithHeader.set(events, 8)
  
  // Combine header and track
  const result = new Uint8Array(header.length + trackWithHeader.length)
  result.set(header, 0)
  result.set(trackWithHeader, header.length)
  
  return result
}