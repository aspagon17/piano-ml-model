import { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import FallingNotes, { FallingNote } from './FallingNotes'
import SongSelector from './SongSelector'
import LearningControls from './LearningControls'

export interface Song {
  id: string
  title: string
  bpm: number
  notes: Array<{
    note: number
    startTime: number
    duration: number
    velocity: number
  }>
}

interface LearningModeProps {
  onPlayNote: (note: number) => void
  onStopNote: (note: number) => void
  activeNotes: number[]
  noteRange: { first: number, last: number }
  pianoWidth: number
  onClose: () => void
}

export default function LearningMode({
  onPlayNote,
  onStopNote,
  activeNotes,
  noteRange,
  pianoWidth,
  onClose
}: LearningModeProps) {
  const [selectedSong, setSelectedSong] = useState<Song | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [score, setScore] = useState({ correct: 0, missed: 0 })
  const [waitingForCorrectNote, setWaitingForCorrectNote] = useState<number | null>(null)
  
  const startTimeRef = useRef<number>(0)
  const pausedTimeRef = useRef<number>(0)
  const animationFrameRef = useRef<number>()
  
  // Convert song notes to falling notes format
  const fallingNotes: FallingNote[] = selectedSong?.notes.map((note, index) => ({
    ...note,
    id: `${selectedSong.id}-${index}`
  })) || []

  // Update current time
  const updateTime = useCallback(() => {
    if (isPlaying && !isPaused && !waitingForCorrectNote) {
      const now = Date.now()
      const elapsed = (now - startTimeRef.current - pausedTimeRef.current) * speed
      setCurrentTime(elapsed)
      animationFrameRef.current = requestAnimationFrame(updateTime)
    }
  }, [isPlaying, isPaused, speed, waitingForCorrectNote])

  // Start/stop time updates
  useEffect(() => {
    if (isPlaying && !isPaused && !waitingForCorrectNote) {
      animationFrameRef.current = requestAnimationFrame(updateTime)
    } else {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [isPlaying, isPaused, updateTime, waitingForCorrectNote])

  // Check for required notes and pause if needed
  useEffect(() => {
    if (!isPlaying || !selectedSong) return

    const currentNotes = selectedSong.notes.filter(note => 
      currentTime >= note.startTime && 
      currentTime <= note.startTime + note.duration
    )

    if (currentNotes.length > 0) {
      const requiredNotes = currentNotes.map(n => n.note)
      const playingCorrectNotes = requiredNotes.every(note => activeNotes.includes(note))
      
      if (!playingCorrectNotes) {
        // Find the first missing note
        const missingNote = requiredNotes.find(note => !activeNotes.includes(note))
        if (missingNote !== undefined) {
          setWaitingForCorrectNote(missingNote)
          setIsPaused(true)
        }
      } else if (waitingForCorrectNote && activeNotes.includes(waitingForCorrectNote)) {
        // Correct note was played, resume
        setWaitingForCorrectNote(null)
        setIsPaused(false)
        setScore(prev => ({ ...prev, correct: prev.correct + 1 }))
        
        // Resume timing
        startTimeRef.current = Date.now() - (currentTime / speed)
        pausedTimeRef.current = 0
      }
    } else {
      // No notes required right now, make sure we're not paused
      if (waitingForCorrectNote) {
        setWaitingForCorrectNote(null)
        setIsPaused(false)
      }
    }
  }, [currentTime, activeNotes, selectedSong, isPlaying, waitingForCorrectNote, speed])

  // Handle play/pause
  const handlePlayPause = () => {
    if (!selectedSong) return

    if (!isPlaying) {
      // Start playing
      setIsPlaying(true)
      setIsPaused(false)
      startTimeRef.current = Date.now() - (currentTime / speed)
      pausedTimeRef.current = 0
    } else if (isPaused && !waitingForCorrectNote) {
      // Resume from manual pause
      setIsPaused(false)
      startTimeRef.current = Date.now() - (currentTime / speed)
      pausedTimeRef.current = 0
    } else {
      // Pause manually
      setIsPaused(true)
    }
  }

  // Handle restart
  const handleRestart = () => {
    setCurrentTime(0)
    setIsPlaying(false)
    setIsPaused(false)
    setWaitingForCorrectNote(null)
    setScore({ correct: 0, missed: 0 })
    startTimeRef.current = 0
    pausedTimeRef.current = 0
  }

  // Handle speed change
  const handleSpeedChange = (newSpeed: number) => {
    if (isPlaying && !isPaused) {
      // Adjust timing for speed change
      const now = Date.now()
      const elapsed = (now - startTimeRef.current - pausedTimeRef.current) * speed
      startTimeRef.current = now - (elapsed / newSpeed)
      pausedTimeRef.current = 0
    }
    setSpeed(newSpeed)
  }

  // Load songs from JSON
  useEffect(() => {
    fetch('/assets/midi/songs.json')
      .then(response => response.json())
      .then(data => {
        if (data.songs && data.songs.length > 0) {
          setSelectedSong(data.songs[0])
        }
      })
      .catch(error => console.error('Error loading songs:', error))
  }, [])

  return (
    <div className="relative w-full h-full bg-gradient-to-b from-slate-800 to-slate-900">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-40 bg-white bg-opacity-95 backdrop-blur-sm p-4 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="Exit Learning Mode"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <h2 className="text-xl font-semibold text-gray-800">Piano Learning Mode</h2>
          </div>
          
          <div className="flex items-center space-x-4">
            <SongSelector 
              selectedSong={selectedSong}
              onSongChange={setSelectedSong}
            />
            <div className="text-sm text-gray-600">
              Score: {score.correct} correct, {score.missed} missed
            </div>
          </div>
        </div>

        <div className="mt-4">
          <LearningControls
            isPlaying={isPlaying}
            isPaused={isPaused}
            speed={speed}
            currentTime={currentTime}
            totalTime={selectedSong?.notes.reduce((max, note) => 
              Math.max(max, note.startTime + note.duration), 0) || 0}
            onPlayPause={handlePlayPause}
            onRestart={handleRestart}
            onSpeedChange={handleSpeedChange}
            waitingForNote={waitingForCorrectNote}
          />
        </div>
      </div>

      {/* Learning area with falling notes */}
      <div className="absolute inset-0 pt-32">
        <AnimatePresence>
          {selectedSong && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative w-full h-full"
            >
              <FallingNotes
                notes={fallingNotes}
                currentTime={currentTime}
                noteRange={noteRange}
                pianoWidth={pianoWidth}
                speed={200 * speed} // Base speed of 200 pixels per second
                playedNotes={activeNotes}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Waiting message overlay */}
        <AnimatePresence>
          {waitingForCorrectNote && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 z-30"
            >
              <div className="bg-white rounded-lg p-6 text-center shadow-xl">
                <div className="text-2xl font-bold text-gray-800 mb-2">
                  Waiting for correct note...
                </div>
                <div className="text-lg text-gray-600">
                  Press: {['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][waitingForCorrectNote % 12]}
                  {Math.floor(waitingForCorrectNote / 12) - 1}
                </div>
                <div className="mt-4 w-16 h-16 mx-auto bg-blue-500 rounded-full flex items-center justify-center text-white font-bold">
                  {waitingForCorrectNote}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}