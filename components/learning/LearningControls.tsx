interface LearningControlsProps {
  isPlaying: boolean
  isPaused: boolean
  speed: number
  currentTime: number
  totalTime: number
  onPlayPause: () => void
  onRestart: () => void
  onSpeedChange: (speed: number) => void
  waitingForNote: number | null
}

export default function LearningControls({
  isPlaying,
  isPaused,
  speed,
  currentTime,
  totalTime,
  onPlayPause,
  onRestart,
  onSpeedChange,
  waitingForNote
}: LearningControlsProps) {
  const formatTime = (timeMs: number) => {
    const seconds = Math.floor(timeMs / 1000)
    const minutes = Math.floor(seconds / 60)
    return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`
  }

  const progressPercent = totalTime > 0 ? (currentTime / totalTime) * 100 : 0

  const speedOptions = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2]

  return (
    <div className="flex items-center space-x-6">
      {/* Play/Pause Button */}
      <button
        onClick={onPlayPause}
        disabled={waitingForNote !== null}
        className={`p-3 rounded-full shadow-lg transition-all duration-200 ${
          waitingForNote 
            ? 'bg-yellow-500 cursor-not-allowed'
            : isPlaying && !isPaused
            ? 'bg-red-500 hover:bg-red-600 text-white'
            : 'bg-green-500 hover:bg-green-600 text-white'
        }`}
        title={
          waitingForNote 
            ? 'Waiting for correct note'
            : isPlaying && !isPaused 
            ? 'Pause'
            : 'Play'
        }
      >
        {waitingForNote ? (
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
          </svg>
        ) : isPlaying && !isPaused ? (
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>
          </svg>
        ) : (
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z"/>
          </svg>
        )}
      </button>

      {/* Restart Button */}
      <button
        onClick={onRestart}
        className="p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
        title="Restart"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      </button>

      {/* Progress Bar */}
      <div className="flex-1 max-w-md">
        <div className="flex justify-between text-sm text-gray-600 mb-1">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(totalTime)}</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${Math.min(progressPercent, 100)}%` }}
          />
        </div>
      </div>

      {/* Speed Control */}
      <div className="flex items-center space-x-2">
        <label className="text-sm font-medium text-gray-700">Speed:</label>
        <select
          value={speed}
          onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
          className="px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {speedOptions.map(option => (
            <option key={option} value={option}>
              {option}x
            </option>
          ))}
        </select>
      </div>

      {/* Status Indicator */}
      <div className="flex items-center space-x-2">
        <div className={`w-3 h-3 rounded-full ${
          waitingForNote 
            ? 'bg-yellow-500 animate-pulse'
            : isPlaying && !isPaused
            ? 'bg-green-500'
            : 'bg-gray-400'
        }`} />
        <span className="text-sm text-gray-600">
          {waitingForNote 
            ? 'Waiting...'
            : isPlaying && !isPaused
            ? 'Playing'
            : isPaused
            ? 'Paused'
            : 'Stopped'
          }
        </span>
      </div>
    </div>
  )
}