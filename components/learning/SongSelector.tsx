import { useState, useEffect } from 'react'
import { Song } from './LearningMode'

interface SongSelectorProps {
  selectedSong: Song | null
  onSongChange: (song: Song) => void
}

export default function SongSelector({ selectedSong, onSongChange }: SongSelectorProps) {
  const [songs, setSongs] = useState<Song[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    fetch('/assets/midi/songs.json')
      .then(response => response.json())
      .then(data => {
        setSongs(data.songs || [])
        setIsLoading(false)
      })
      .catch(error => {
        console.error('Error loading songs:', error)
        setIsLoading(false)
      })
  }, [])

  const handleSongChange = (songId: string) => {
    const song = songs.find(s => s.id === songId)
    if (song) {
      onSongChange(song)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center space-x-2">
        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
        <span className="text-sm text-gray-600">Loading songs...</span>
      </div>
    )
  }

  return (
    <div className="relative">
      <label className="block text-sm font-medium text-gray-700 mb-1">
        Select Song
      </label>
      <select
        value={selectedSong?.id || ''}
        onChange={(e) => handleSongChange(e.target.value)}
        className="block w-64 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm bg-white"
      >
        <option value="" disabled>Choose a song...</option>
        {songs.map(song => (
          <option key={song.id} value={song.id}>
            {song.title}
          </option>
        ))}
      </select>
      
      {selectedSong && (
        <div className="mt-2 text-xs text-gray-500">
          {selectedSong.notes.length} notes • {selectedSong.bpm} BPM • 
          {Math.round((selectedSong.notes.reduce((max, note) => 
            Math.max(max, note.startTime + note.duration), 0)) / 1000)}s
        </div>
      )}
    </div>
  )
}