import { motion } from 'framer-motion'
import React from 'react'
import { useEffect, useMemo } from 'react'

export interface FallingNote {
  note: number
  startTime: number
  duration: number
  velocity: number
  id: string
}

interface FallingNotesProps {
  notes: FallingNote[]
  currentTime: number
  noteRange: { first: number, last: number }
  pianoWidth: number
  speed: number
  onNoteHit?: (note: number) => void
  playedNotes: number[]
}

const NOTE_HEIGHT = 120
const FALL_DISTANCE = 250
const PIANO_KEY_HEIGHT = 120

// Helper function to calculate key width and position
function getKeyInfo(noteNumber: number, noteRange: { first: number, last: number }, pianoWidth: number) {
  const totalKeys = noteRange.last - noteRange.first + 1
  const whiteKeyWidth = pianoWidth / (totalKeys * 0.7) // Approximate ratio for white keys
  const blackKeyWidth = whiteKeyWidth * 0.6
  
  // Check if it's a black key
  const noteInOctave = (noteNumber - 12) % 12
  const isBlackKey = [1, 3, 6, 8, 10].includes(noteInOctave)
  
  // Calculate position
  let position = 0
  for (let i = noteRange.first; i < noteNumber; i++) {
    const currentNoteInOctave = (i - 12) % 12
    const isCurrentBlack = [1, 3, 6, 8, 10].includes(currentNoteInOctave)
    if (!isCurrentBlack) {
      position += whiteKeyWidth
    }
  }
  
  // Adjust for black keys
  if (isBlackKey) {
    position -= blackKeyWidth / 2
  }
  
  return {
    position,
    width: isBlackKey ? blackKeyWidth : whiteKeyWidth,
    isBlackKey
  }
}

export default function ({
  notes,
  currentTime,
  noteRange,
  pianoWidth,
  speed,
  onNoteHit,
  playedNotes = []
}: FallingNotesProps) {
  // Filter and calculate positions for visible notes
  const visibleNotes = useMemo(() => {
    return notes
      .filter(note => {
        // Only show notes within the piano range
        if (note.note < noteRange.first || note.note > noteRange.last) return false
        
        // Calculate when note should be visible (accounting for fall time)
        const fallTime = (FALL_DISTANCE / speed) * 1000 // Convert to milliseconds
        const noteStartVisible = note.startTime - fallTime
        const noteEndVisible = note.startTime + note.duration + 500 // Keep visible briefly after hit
        
        return currentTime >= noteStartVisible && currentTime <= noteEndVisible
      })
      .map(note => {
        const keyInfo = getKeyInfo(note.note, noteRange, pianoWidth)
        const fallTime = (FALL_DISTANCE / speed) * 1000
        
        // Calculate Y position based on timing
        const timeUntilHit = note.startTime - currentTime
        const pixelsPerMs = speed / 1000
        
        let yPosition: number
        if (timeUntilHit > 0) {
          // Note is still falling
          yPosition = -NOTE_HEIGHT - (timeUntilHit * pixelsPerMs)
        } else if (currentTime <= note.startTime + note.duration) {
          // Note should be played now (at piano level)
          yPosition = FALL_DISTANCE - PIANO_KEY_HEIGHT
        } else {
          // Note has passed
          yPosition = FALL_DISTANCE + ((currentTime - note.startTime - note.duration) * pixelsPerMs)
        }
        
        // Check if note is currently being played correctly
        const isPlayed = playedNotes.includes(note.note)
        const shouldBePlayed = currentTime >= note.startTime && currentTime <= note.startTime + note.duration
        const isCorrect = shouldBePlayed && isPlayed
        const isMissed = shouldBePlayed && !isPlayed && currentTime > note.startTime + 100 // 100ms grace period
        
        return {
          ...note,
          ...keyInfo,
          yPosition,
          isPlayed,
          shouldBePlayed,
          isCorrect,
          isMissed
        }
      })
  }, [notes, currentTime, noteRange, pianoWidth, speed, playedNotes])

  // Check for note hits
  useEffect(() => {
    visibleNotes.forEach(note => {
      if (note.shouldBePlayed && Math.abs(note.yPosition - (FALL_DISTANCE - PIANO_KEY_HEIGHT)) < 20) {
        onNoteHit?.(note.note)
      }
    })
  }, [visibleNotes, onNoteHit])

  return (
    <div 
      className="absolute inset-0 pointer-events-none overflow-hidden"
      style={{ height: FALL_DISTANCE + PIANO_KEY_HEIGHT }}
    >
      {visibleNotes.map(note => (
        <motion.div
          key={note.id}
          className={`absolute rounded-sm border-2 transition-colors duration-150 ${
            note.isCorrect 
              ? 'bg-green-400 border-green-600' 
              : note.isMissed 
              ? 'bg-red-400 border-red-600' 
              : note.shouldBePlayed
              ? 'bg-yellow-400 border-yellow-600'
              : note.isBlackKey
              ? 'bg-purple-500 border-purple-700'
              : 'bg-blue-500 border-blue-700'
          }`}
          style={{
            left: note.position,
            width: note.width,
            height: Math.max(NOTE_HEIGHT, (note.duration / 1000) * speed),
            transform: `translateY(${note.yPosition}px)`,
            zIndex: note.isBlackKey ? 20 : 10
          }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ 
            opacity: note.yPosition > FALL_DISTANCE + 50 ? 0 : 1,
            scale: note.shouldBePlayed ? 1.1 : 1
          }}
          transition={{ duration: 0.1 }}
        >
          {/* Note indicator */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-white text-xs font-bold opacity-80">
              {note.note % 12 === 0 && 'C'}
              {note.note % 12 === 2 && 'D'}
              {note.note % 12 === 4 && 'E'}
              {note.note % 12 === 5 && 'F'}
              {note.note % 12 === 7 && 'G'}
              {note.note % 12 === 9 && 'A'}
              {note.note % 12 === 11 && 'B'}
              {note.note % 12 === 1 && 'C#'}
              {note.note % 12 === 3 && 'D#'}
              {note.note % 12 === 6 && 'F#'}
              {note.note % 12 === 8 && 'G#'}
              {note.note % 12 === 10 && 'A#'}
            </div>
          </div>
        </motion.div>
      ))}
      
      {/* Hit line indicator */}
      <div 
        className="absolute left-0 right-0 h-1 bg-white bg-opacity-50 border-t-2 border-white"
        style={{ 
          top: FALL_DISTANCE - PIANO_KEY_HEIGHT - 10,
          zIndex: 30
        }}
      />
    </div>
  )
}