'use client';

import { PracticePhase } from '@/lib/types';

interface PracticeControlsProps {
  phase: PracticePhase;
  onStart: () => void;
  onSkipPause: () => void;
  canStart: boolean;
}

export function PracticeControls({ phase, onStart, onSkipPause, canStart }: PracticeControlsProps) {
  return (
    <div className="flex flex-col items-center space-y-4">
      {phase === 'idle' && canStart && (
        <button
          onClick={onStart}
          className="bg-green-600 text-white px-8 py-3 rounded-lg text-lg font-semibold hover:bg-green-700 transition-colors"
        >
          开始练习
        </button>
      )}

      {phase === 'shadowing' && (
        <button
          onClick={onSkipPause}
          className="bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700 transition-colors"
        >
          跳过停顿
        </button>
      )}
    </div>
  );
}
