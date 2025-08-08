import MidiPlayer from 'midi-player-js'

export interface ParsedNote {
  note: number
  startTime: number
  duration: number
  velocity: number
}

export interface ParsedSong {
  title: string
  notes: ParsedNote[]
  totalDuration: number
  bpm: number
}

export class MidiParser {
  private player: MidiPlayer.Player

  constructor() {
    this.player = new MidiPlayer.Player()
  }

  async parseMidiFile(url: string, title: string): Promise<ParsedSong> {
    return new Promise((resolve, reject) => {
      try {
        // Load the MIDI file
        this.player.loadFile(url)
        
        const notes: ParsedNote[] = []
        const activeNotes: Map<number, { startTime: number, velocity: number }> = new Map()
        
        let currentTime = 0
        let bpm = 120 // Default BPM
        
        // Parse events to extract notes
        this.player.getEvents().forEach((event: any) => {
          const tick = event.tick || 0
          const timeMs = (tick / this.player.division) * (60000 / bpm)
          
          if (event.name === 'Set Tempo') {
            // Update BPM from MIDI file
            bpm = 60000000 / event.data
          }
          
          if (event.name === 'Note on' && event.velocity > 0) {
            // Note starts
            activeNotes.set(event.noteNumber, {
              startTime: timeMs,
              velocity: event.velocity
            })
          }
          
          if (event.name === 'Note off' || (event.name === 'Note on' && event.velocity === 0)) {
            // Note ends
            const noteStart = activeNotes.get(event.noteNumber)
            if (noteStart) {
              const duration = timeMs - noteStart.startTime
              notes.push({
                note: event.noteNumber,
                startTime: noteStart.startTime,
                duration: Math.max(duration, 100), // Minimum 100ms duration
                velocity: noteStart.velocity
              })
              activeNotes.delete(event.noteNumber)
            }
          }
          
          currentTime = Math.max(currentTime, timeMs)
        })
        
        // Sort notes by start time
        notes.sort((a, b) => a.startTime - b.startTime)
        
        resolve({
          title,
          notes,
          totalDuration: currentTime,
          bpm
        })
      } catch (error) {
        reject(error)
      }
    })
  }

  // Convert MIDI note number to piano key position
  static noteToKeyPosition(midiNote: number, noteRange: { first: number, last: number }): number {
    return midiNote - noteRange.first
  }

  // Check if note is within the piano's visible range
  static isNoteInRange(midiNote: number, noteRange: { first: number, last: number }): boolean {
    return midiNote >= noteRange.first && midiNote <= noteRange.last
  }
}