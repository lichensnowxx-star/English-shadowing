export interface TranscriptItem {
  text: string;
  start: number;
  dur: number;
}

export interface Slice {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  duration: number;
  translation?: string;
}

export type PracticePhase = 'idle' | 'playing' | 'shadowing' | 'transitioning';

export interface PracticeState {
  currentSliceIndex: number;
  currentRound: number;
  phase: PracticePhase;
  countdown: number;
  isPlaying: boolean;
}

export interface Note {
  id: string;
  createdAt: Date;
  userId: string;
  videoId: string;
  timestamp: number;
  content: string;
  sliceId?: string;
}

export type SliceStatus = 'untouched' | 'practicing' | 'mastered';

export interface UserProgress {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  videoId: string;
  sliceId: string;
  status: SliceStatus;
  roundsCompleted: number;
  lastPracticedAt?: Date;
}

export interface Video {
  id: string;
  createdAt: Date;
  userId: string;
  url: string;
  title?: string;
  platform: string;
  slices: Slice[];
  totalSlices: number;
}
