import { useState, useEffect, useCallback, useRef } from 'react';
import { Slice, PracticeState } from '@/lib/types';

interface UseShadowingPracticeOptions {
  slices: Slice[];
  onSliceComplete?: (sliceId: string, round: number) => void;
  onRoundComplete?: (sliceId: string) => void;
  onAllComplete?: () => void;
  autoStart?: boolean;
}

const TOTAL_ROUNDS = 3;
const SHADOWING_MULTIPLIER = 1.5; // 1.5倍停顿时间
const MIN_SHADOWING_DURATION = 2;
// const BETWEEN_ROUNDS_PAUSE = 1.5; // 预留：轮次间停顿时间

export function useShadowingPractice(options: UseShadowingPracticeOptions) {
  const { slices, onSliceComplete, onRoundComplete, onAllComplete, autoStart = true } = options;
  
  const [state, setState] = useState<PracticeState>({
    currentSliceIndex: 0,
    currentRound: 1,
    phase: 'idle',
    countdown: 0,
    isPlaying: false,
  });

  const [isPaused, setIsPaused] = useState(false);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const currentSlice = slices[state.currentSliceIndex];

  const clearCountdown = useCallback(() => {
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const startPlaying = useCallback(() => {
    if (!currentSlice || isPaused) return;
    
    clearCountdown();
    setState(prev => ({
      ...prev,
      phase: 'playing',
      isPlaying: true,
      countdown: 0,
    }));
  }, [currentSlice, isPaused, clearCountdown]);

  const startShadowing = useCallback(() => {
    if (!currentSlice || isPaused) return;
    
    const shadowingDuration = Math.max(
      currentSlice.duration * SHADOWING_MULTIPLIER,
      MIN_SHADOWING_DURATION
    );
    
    setState(prev => ({
      ...prev,
      phase: 'shadowing',
      isPlaying: false,
      countdown: shadowingDuration,
    }));

    countdownIntervalRef.current = setInterval(() => {
      setState(prev => {
        if (isPaused) return prev;
        
        const newCountdown = prev.countdown - 0.1;
        
        if (newCountdown <= 0) {
          clearCountdown();
          return { ...prev, countdown: 0 };
        }
        
        return { ...prev, countdown: newCountdown };
      });
    }, 100);
  }, [currentSlice, isPaused, clearCountdown]);

  const finishSlice = useCallback(() => {
    if (!currentSlice) return;
    
    onSliceComplete?.(currentSlice.id, state.currentRound);
    
    if (state.currentRound >= TOTAL_ROUNDS) {
      onRoundComplete?.(currentSlice.id);
      
      if (state.currentSliceIndex < slices.length - 1) {
        setState(prev => ({
          ...prev,
          currentSliceIndex: prev.currentSliceIndex + 1,
          currentRound: 1,
          phase: 'idle',
          countdown: 0,
          isPlaying: false,
        }));
      } else {
        onAllComplete?.();
        setState(prev => ({
          ...prev,
          phase: 'idle',
          isPlaying: false,
        }));
      }
    } else {
      setState(prev => ({
        ...prev,
        currentRound: prev.currentRound + 1,
        phase: 'idle',
        countdown: 0,
        isPlaying: false,
      }));
    }
  }, [
    currentSlice,
    state.currentRound,
    state.currentSliceIndex,
    slices.length,
    onSliceComplete,
    onRoundComplete,
    onAllComplete,
  ]);

  const handleSliceEnded = useCallback(() => {
    startShadowing();
  }, [startShadowing]);

  const handleCountdownEnd = useCallback(() => {
    if (state.phase === 'shadowing' && state.countdown <= 0) {
      finishSlice();
    }
  }, [state.phase, state.countdown, finishSlice]);

  const skipPause = useCallback(() => {
    clearCountdown();
    finishSlice();
  }, [clearCountdown, finishSlice]);

  const togglePause = useCallback(() => {
    setIsPaused(prev => !prev);
  }, []);

  const seekToSlice = useCallback((index: number) => {
    if (index < 0 || index >= slices.length) return;
    
    clearCountdown();
    setIsPaused(false);
    setState({
      currentSliceIndex: index,
      currentRound: 1,
      phase: 'idle',
      countdown: 0,
      isPlaying: false,
    });
  }, [slices.length, clearCountdown]);

  useEffect(() => {
    if (state.countdown <= 0 && state.phase === 'shadowing' && !isPaused) {
      handleCountdownEnd();
    }
  }, [state.countdown, state.phase, isPaused, handleCountdownEnd]);

  useEffect(() => {
    if (state.phase === 'idle' && slices.length > 0 && !isPaused && autoStart) {
      const timer = setTimeout(() => {
        startPlaying();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [state.phase, state.currentSliceIndex, state.currentRound, slices.length, isPaused, autoStart, startPlaying]);

  useEffect(() => {
    return () => clearCountdown();
  }, [clearCountdown]);

  return {
    state,
    currentSlice,
    isPaused,
    startPlaying,
    handleSliceEnded,
    skipPause,
    togglePause,
    seekToSlice,
    totalRounds: TOTAL_ROUNDS,
  };
}
