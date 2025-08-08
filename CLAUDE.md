# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a live collaborative piano application built with Next.js 15 and Liveblocks v2. Multiple users can join the same piano session, play different instruments simultaneously, and see each other's presence in real-time. The application also includes a **Piano Learning Mode** with Synthesia-style falling notes for visual piano learning.

## Key Commands

### Development
- `pnpm install` - Install dependencies 
- `pnpm run dev` - Start development server
- `pnpm run build` - Build for production
- `pnpm run start` - Start production server

### Environment Setup
- Create `.env.local` with `LIVEBLOCKS_SECRET_KEY=sk_test_yourkey`
- Get your secret key from [Liveblocks dashboard](https://liveblocks.io/dashboard/apikeys)

## Architecture Overview

### Core Components Structure
- **LivePiano** (`components/LivePiano.tsx`) - Main piano component handling audio, keyboard shortcuts, responsive layout, and instrument rendering
- **PianoDemo** (`pages/piano.tsx`) - Liveblocks integration wrapper that manages presence state and user interactions
- **SoundfontProvider** (`components/react-piano-custom/`) - Custom fork of react-piano with audio synthesis
- **LearningMode** (`components/learning/LearningMode.tsx`) - Piano learning interface with falling notes visualization
- **FallingNotes** (`components/learning/FallingNotes.tsx`) - Visual component for Synthesia-style falling note display

### Liveblocks Integration
- **Config** (`liveblocks.config.ts`) - Defines presence types and room context
- **Auth** (`pages/api/auth.ts`) - Authentication endpoint generating random users with avatars/colors
- **Middleware** (`middleware.ts`) - Auto-generates room IDs for new sessions

### Key Data Flow
1. Users enter the app and get assigned to a room via middleware
2. Authentication endpoint creates random user profiles with avatar/color
3. Piano interactions update Liveblocks presence with instrument and active notes
4. All users see real-time presence updates as colored piano keys
5. Each user's instrument sounds are synthesized locally via SoundfontProvider

### Presence State Structure
```typescript
type Presence = {
  instrument: string  // Selected instrument name
  notes: number[]     // Currently pressed MIDI note numbers
}
```

### Instruments Available
The app includes 10 instruments: piano, organ, synth, guitar, fiddle, steelpan, marimba, trumpet, piccolo, choir. Soundfont files are stored in `public/assets/instruments/`.

### Responsive Design
- Desktop: Full 88-key range (C3-A5) with QWERTY + bottom row keyboard shortcuts
- Mobile: Reduced range (C3-E4) with bottom row shortcuts only
- Piano width adapts based on screen size

## Piano Learning Mode Features
- **Falling Notes Visualization**: Synthesia-style notes fall from top to piano keys
- **Interactive Learning**: Song progression pauses when incorrect notes are played
- **Sample Songs**: Pre-loaded beginner songs (Mary Had a Little Lamb, Twinkle Twinkle, etc.)
- **Speed Control**: Adjustable playback speed (0.25x to 2x)
- **Real-time Feedback**: Visual indicators for correct/incorrect/missed notes
- **Progress Tracking**: Score tracking with correct and missed note counts

### Learning Mode Components
- `components/learning/LearningMode.tsx` - Main learning interface and song playback logic
- `components/learning/FallingNotes.tsx` - Visual falling notes with hit detection
- `components/learning/SongSelector.tsx` - Dropdown for choosing practice songs
- `components/learning/LearningControls.tsx` - Play/pause, speed, and progress controls
- `public/assets/midi/songs.json` - Sample song data in JSON format
- `utils/midiParser.ts` - MIDI parsing utilities (currently unused, prepared for future MIDI file support)

## File Structure Notes
- `components/react-piano-custom/` - Customized react-piano fork for multi-layered rendering
- `components/learning/` - Piano learning mode components
- `types.ts` - Shared TypeScript type definitions
- `public/assets/` - Static assets including avatars, instrument soundfonts, and learning songs
- Uses Tailwind CSS for styling and Framer Motion for animations