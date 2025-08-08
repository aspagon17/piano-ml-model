import { RoomProvider, useOthers, useSelf, useUpdateMyPresence } from '../liveblocks.config'
import LivePiano, { instrumentNames } from '../components/LivePiano'
import LearningMode from '../components/learning/LearningMode'
import { ChangeEvent, Fragment, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ClientSideSuspense } from '@liveblocks/react'

const DEFAULT_INSTRUMENT = 'piano'

/*
 * This example shows how to use Liveblocks to build a live piano app.
 * Multiple users can connect at once and play together.
 */
export default function Root () {
  let room: string = ''

  // If in browser, get value of ?room= from the URL
  // The room parameter is added in pages/_middleware.ts
  if (typeof window !== 'undefined') {
    room = new URLSearchParams(document.location.search).get('room') || ''
  }

  return (
    <RoomProvider
      id={'live-piano-' + room}
      initialPresence={{ instrument: DEFAULT_INSTRUMENT, notes: [] }}
    >
      <ClientSideSuspense fallback={<Loading />}>
        {() => <PianoDemo />}
      </ClientSideSuspense>
    </RoomProvider>
  )
}

/*
 * The piano component is called LivePiano
 * LivePiano takes an array of NotePresence objects, one for each user
 * Add a note to `notes[]` to play it, and remove it from `notes[]` to stop it
 * Notes are in MIDI format. [52, 55, 57] will play a chord of E3, G3, A3
 */
type NotePresence = {
  instrument: string
  notes: number[]
  picture: string
  color: string
  name: string
  id: number
}

/*
 * PianoDemo is a Liveblocks wrapper around the LivePiano component
 * We're converting our presence, and others presence, into a NotePresence array
 * We then pass this array, `activeNotes`, to LivePiano
 */
function PianoDemo () {
  const updateMyPresence = useUpdateMyPresence()
  const [isLearningMode, setIsLearningMode] = useState(false)
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1000,
    height: typeof window !== 'undefined' ? window.innerHeight : 400
  })
  const [pianoWidth, setPianoWidth] = useState<number>(1000)
  const [noteRange, setNoteRange] = useState<any>({ first: 36, last: 96 })

  const myNotes: NotePresence = useSelf(me => ({
    ...me.info,
    ...me.presence,
    id: me.connectionId
  }))

  const othersNotes: NotePresence[] = useOthers(others =>
    others.map((other => ({
      ...other.info,
      ...other.presence,
      id: other.connectionId
    }))
  ))

  const activeNotes: NotePresence[] = [myNotes, ...othersNotes]

  // When local user plays a note, add note (if not already being played) and update myPresence
  function handlePlayNote (note: number) {
    if (!myNotes.notes.includes(note)) {
      const myNewNotes = [...myNotes.notes, note]
      updateMyPresence({ notes: myNewNotes })
    }
  }

  // When local user releases a note, remove note and update myPresence
  function handleStopNote (note: number) {
    const myNewNotes = [...myNotes.notes.filter(n => {
      return n !== note
    })]
    updateMyPresence({ notes: myNewNotes })
  }

  // Change local user's instrument
  function handleInstrumentChange (e: ChangeEvent<HTMLSelectElement>) {
    updateMyPresence({ instrument: e.target.value })
  }

  // Learning mode handlers
  const handleLearningPlayNote = (note: number) => {
    handlePlayNote(note)
  }

  const handleLearningStopNote = (note: number) => {
    handleStopNote(note)
  }

  if (isLearningMode) {
    return (
      <div className="h-screen w-screen relative">
        <LearningMode
          onPlayNote={handleLearningPlayNote}
          onStopNote={handleLearningStopNote}
          activeNotes={myNotes.notes}
          noteRange={noteRange}
          pianoWidth={pianoWidth}
          onClose={() => setIsLearningMode(false)}
        />
        <div className="absolute bottom-0 left-0 right-0">
          <LivePiano
            activeNotes={activeNotes}
            onPlayNote={handlePlayNote}
            onStopNote={handleStopNote}
            defaultInstrument={DEFAULT_INSTRUMENT}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gray-100 flex justify-center items-center h-full">
      <div className="flex flex-col drop-shadow-xl">
        <div className="bg-white mb-[1px] flex justify-end rounded-t-lg overflow-hidden">
          <div className="p-6 pr-0 sm:pr-6 flex flex-grow">
            <Avatar url={myNotes.picture} color={myNotes.color} />
            <div className="ml-3">
              <div className="font-semibold">You</div>
              <SelectInstrument onInstrumentChange={handleInstrumentChange} />
            </div>
          </div>
          <div className="flex items-center px-4">
            <button
              onClick={() => setIsLearningMode(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
            >
              🎓 Learn Piano
            </button>
          </div>
          {othersNotes.reverse().map(({ picture, name, color, instrument, id }) => (
            <Fragment key={id}>
              <motion.div className="py-6 px-4 xl:px-6 first:pl-6 last:pr-6 hidden lg:flex opacity-0" animate={{ y: [-100, 0], opacity: [0, 1] }}>
                <Avatar url={picture} color={color} />
                <div className="ml-3">
                  <div className="font-semibold">{name}</div>
                  <div>{capitalize(instrument)}</div>
                </div>
              </motion.div>
              <div className="flex lg:hidden justify-center items-center last:pr-6">
                <Avatar url={picture} color={color} />
              </div>
            </Fragment>
          ))}
        </div>
        <LivePiano
          activeNotes={activeNotes}
          onPlayNote={handlePlayNote}
          onStopNote={handleStopNote}
          defaultInstrument={DEFAULT_INSTRUMENT}
        />
      </div>
      <motion.div animate={{ opacity: [1, 0], transitionEnd: { display: 'none' } }} className="absolute inset-0 bg-gray-100" />
    </div>
  )
}

// HTML select element, for instrument selection
function SelectInstrument ({ onInstrumentChange }: { onInstrumentChange: (event: ChangeEvent<HTMLSelectElement>) => void }) {
  const select = useRef<HTMLSelectElement>(null)

  function handleChange (event: ChangeEvent<HTMLSelectElement>) {
    select.current?.blur()
    onInstrumentChange(event)
  }

  return (
    <div className="relative">
      <span className="absolute top-0.5 -left-1 flex items-center pr-2 pointer-events-none">
        <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M10 3a1 1 0 01.707.293l3 3a1 1 0 01-1.414 1.414L10 5.414 7.707 7.707a1 1 0 01-1.414-1.414l3-3A1 1 0 0110 3zm-3.707 9.293a1 1 0 011.414 0L10 14.586l2.293-2.293a1 1 0 011.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </span>
      <select
        ref={select}
        onChange={handleChange}
        defaultValue={DEFAULT_INSTRUMENT}
        className="outline-0 rounded-sm bg-transparent hover:ring-2 focus:ring-2 cursor-pointer mt-0.5 appearance-none w-full px-4 py-0.5 -mt-1.5"
      >
        {instrumentNames.map(instrument => (
          <option key={instrument} value={instrument}>
            {capitalize(instrument)}
          </option>
        ))}
      </select>
    </div>
  )
}

function Avatar ({ url = '', color = '' }) {
  return (
    <span className="inline-block relative">
      <img
        className="h-12 w-12 rounded-full ring-4 ring-white"
        src={url}
        alt=""
      />
      <span style={{ backgroundColor: color }} className="absolute bottom-0 right-0 block h-3 w-3 rounded-full ring-2 ring-white" />
    </span>
  )
}

function Loading () {
  return (
    <div className="bg-gray-100 w-full h-full flex justify-center items-center">
      <span>Connecting...</span>
    </div>
  )
}

function capitalize (str: string) {
  return str.charAt(0).toUpperCase() + str.slice(1)
}
