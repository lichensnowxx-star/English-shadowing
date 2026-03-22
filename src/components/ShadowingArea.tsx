'use client';

import { Slice, PracticePhase } from '@/lib/types';

interface ShadowingAreaProps {
  slice: Slice | null;
  phase: PracticePhase;
  countdown?: number;
  showTranslation: boolean;
  currentRound: number;
  totalRounds: number;
  videoUrl?: string;
  currentTime?: number; // 新增：当前视频播放时间
  isWaitingForSlice?: boolean; // 新增：是否处于等待期
}

const PLAYING_COLOR = 'text-green-800';
const SHADOWING_COLOR = 'text-yellow-500';
const IDLE_COLOR = 'text-gray-700';
const WAITING_COLOR = 'text-gray-400';

export function ShadowingArea({ 
  slice, 
  phase, 
  countdown, 
  showTranslation, 
  currentRound, 
  totalRounds,
  videoUrl,
  currentTime = 0,
  isWaitingForSlice = false,
}: ShadowingAreaProps) {
  const getTextColor = () => {
    if (isWaitingForSlice) {
      return WAITING_COLOR;
    }
    switch (phase) {
      case 'playing':
        return PLAYING_COLOR;
      case 'shadowing':
        return SHADOWING_COLOR;
      default:
        return IDLE_COLOR;
    }
  };

  const getBgColor = () => {
    if (isWaitingForSlice) {
      return 'bg-gray-50';
    }
    switch (phase) {
      case 'playing':
        return 'bg-green-50';
      case 'shadowing':
        return 'bg-yellow-50';
      default:
        return 'bg-white';
    }
  };

  // 等待期：视频在播放，但还没到当前切片的时间
  if (isWaitingForSlice && slice) {
    return (
      <div className={`w-full h-full flex flex-col items-center justify-center p-8 ${getBgColor()} transition-colors duration-300`}>
        <div className="text-center">
          <div className="text-8xl mb-8">🎵</div>
          <p className="text-3xl text-gray-400 font-light mb-4">
            等待对话开始...
          </p>
          <p className="text-lg text-gray-300">
            下一句将在 {slice.startTime.toFixed(1)}s 开始
          </p>
          <div className="mt-8 w-64 h-2 bg-gray-200 rounded-full overflow-hidden mx-auto">
            <div 
              className="h-full bg-green-400 transition-all duration-300"
              style={{ 
                width: `${Math.min(100, Math.max(0, (currentTime / slice.startTime) * 100))}%` 
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (!slice && videoUrl) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8">
        <div className="text-4xl mb-4">🎬</div>
        <h3 className="text-2xl font-semibold text-gray-700 mb-2">视频播放中</h3>
        <p className="text-gray-500 text-center max-w-md">
          视频正在播放，但没有可用的字幕用于跟读练习。
          <br />
          如需体验跟读功能，请点击&quot;使用演示数据&quot;按钮。
        </p>
      </div>
    );
  }

  if (!slice) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <p className="text-gray-400 text-xl">请输入 YouTube 视频 URL 开始练习</p>
      </div>
    );
  }

  return (
    <div className={`w-full h-full flex flex-col items-center justify-center p-8 ${getBgColor()} transition-colors duration-300`}>
      <div className="mb-6">
        <span className="text-gray-500 text-lg">
          第 {currentRound} / {totalRounds} 轮
        </span>
      </div>

      <div className="text-center max-w-4xl">
        <p 
          className={`text-6xl font-serif font-bold mb-8 leading-relaxed ${getTextColor()} transition-colors duration-300`}
        >
          {slice.text}
        </p>
        
        {showTranslation && (
          <p className="text-xl text-gray-600">
            {slice.translation || '暂无翻译'}
          </p>
        )}
      </div>

      {phase === 'shadowing' && countdown !== undefined && (
        <div className="mt-12">
          <div className="text-4xl font-bold text-yellow-600">
            {countdown.toFixed(1)}s
          </div>
          <p className="text-yellow-700 mt-2">开始跟读！</p>
        </div>
      )}
    </div>
  );
}
