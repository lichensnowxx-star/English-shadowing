'use client';

import { useState, useCallback } from 'react';
import { VideoPlayer } from '@/components/VideoPlayer';
import { URLInput } from '@/components/URLInput';
import { ShadowingArea } from '@/components/ShadowingArea';
import { FallbackSubtitlePanel } from '@/components/FallbackSubtitlePanel';
import { useShadowingPractice } from '@/hooks/use-shadowing-practice';
import { Slice } from '@/lib/types';

function extractVideoId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) {
      return match[1];
    }
  }
  
  return null;
}

export default function Home() {
  const [videoUrl, setVideoUrl] = useState('');
  const [slices, setSlices] = useState<Slice[]>([]);
  const [loading, setLoading] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [showFallbackPanel, setShowFallbackPanel] = useState(false);
  const [pendingUrl, setPendingUrl] = useState('');
  
  // 新增：跟踪当前视频播放时间和等待状态
  const [currentVideoTime, setCurrentVideoTime] = useState(0);
  const [isWaitingForSlice, setIsWaitingForSlice] = useState(false);

  const {
    state,
    currentSlice,
    isPaused,
    handleSliceEnded,
    togglePause,
    seekToSlice,
    totalRounds,
  } = useShadowingPractice({
    slices,
    autoStart: true,
    onSliceComplete: (sliceId, round) => {
      console.log(`Slice ${sliceId} round ${round} complete`);
    },
    onRoundComplete: (sliceId) => {
      console.log(`Slice ${sliceId} all rounds complete`);
    },
    onAllComplete: () => {
      console.log('All slices complete!');
    },
  });

  const handleURLSubmit = async (url: string) => {
    setLoading(true);
    setWarning(null);
    setShowFallbackPanel(false);
    try {
      const response = await fetch(`/api/youtube/transcript?url=${encodeURIComponent(url)}`);
      const result = await response.json();
      
      if (result.success) {
        setVideoUrl(url);
        setSlices(result.slices);
        if (result.warning) {
          setWarning(result.warning);
        }
        seekToSlice(0);
      } else {
        // 自动字幕抓取失败，显示兜底面板
        setPendingUrl(url);
        setVideoUrl(url); // 先加载视频
        setShowFallbackPanel(true);
        setWarning('自动抓取字幕失败，请使用下方面板手动获取字幕');
      }
    } catch (error) {
      console.error('Error fetching transcript:', error);
      // 网络错误也显示兜底面板
      setPendingUrl(url);
      setVideoUrl(url);
      setShowFallbackPanel(true);
      setWarning('网络连接失败，请使用下方面板手动获取字幕');
    } finally {
      setLoading(false);
    }
  };

  const handleSubtitlesLoaded = useCallback((loadedSlices: Slice[]) => {
    setSlices(loadedSlices);
    setShowFallbackPanel(false);
    setWarning(null);
    seekToSlice(0);
  }, [seekToSlice]);

  const handleVideoTimeUpdate = (currentTime: number) => {
    // 更新当前视频时间状态
    setCurrentVideoTime(currentTime);
    
    if (!currentSlice || slices.length === 0) return;

    // 1. 判定是否处于等待期：当前时间小于当前切片的开始时间
    const isInWaitingPeriod = currentTime < currentSlice.startTime - 0.5; // 0.5秒缓冲
    setIsWaitingForSlice(isInWaitingPeriod);

    // 2. 侦测进度条跳跃：当前时间是否超出了当前切片的合理范围（允许 1.5 秒的缓冲误差）
    const isOutOfBounds = currentTime < currentSlice.startTime - 1.5 || currentTime > currentSlice.endTime + 1.5;

    if (isOutOfBounds) {
      // 遍历切片数组，寻找当前时间落在哪个切片区间内
      const targetIndex = slices.findIndex(
        (slice) => currentTime >= slice.startTime && currentTime <= slice.endTime
      );

      // 如果找到了对应的新切片，且不是当前切片，强制状态机进行跳转！
      if (targetIndex !== -1 && targetIndex !== state.currentSliceIndex) {
        seekToSlice(targetIndex);
        return; // 发生强制跳转后，终止后续正常播放逻辑
      }
    }

    // 3. 原有的正常顺序播放逻辑（到达 B 点自动触发跟读）
    // 只有在非等待期才处理切片结束逻辑
    if (!isInWaitingPeriod && state.phase === 'playing' && !isPaused) {
      if (currentTime >= currentSlice.endTime) {
        handleSliceEnded();
      }
    }
  };

  return (
    <div className="flex h-screen w-full">
      <div className="w-2/5 flex flex-col p-6 border-r bg-gray-50 overflow-y-auto">
        <div className="flex-1 min-h-[300px] mb-6">
          {extractVideoId(videoUrl) ? (
            <VideoPlayer
              url={videoUrl}
              onTimeUpdate={handleVideoTimeUpdate}
              onEnded={handleSliceEnded}
              isPlaying={state.isPlaying && !isPaused}
              startAt={currentSlice?.startTime}
              endAt={currentSlice?.endTime}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-200 rounded-lg">
              <p className="text-gray-500">请输入 YouTube URL</p>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <URLInput onSubmit={handleURLSubmit} loading={loading} />
          
          {/* 兜底字幕面板 */}
          {showFallbackPanel && pendingUrl && (
            <FallbackSubtitlePanel 
              videoUrl={pendingUrl} 
              onSubtitlesLoaded={handleSubtitlesLoaded}
            />
          )}
          
          <div className="flex items-center justify-between">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showTranslation}
                onChange={(e) => setShowTranslation(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <span className="text-sm text-gray-700">显示中文翻译</span>
            </label>
          </div>

          {warning && (
            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-sm text-yellow-800">{warning}</p>
            </div>
          )}

          {slices.length > 0 && (
            <div className="text-center">
              <p className="text-sm text-gray-600">
                共 {slices.length} 个练习切片
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="w-3/5 flex flex-col">
        <div className="flex-1">
          <ShadowingArea
            slice={currentSlice}
            phase={state.phase}
            countdown={state.countdown}
            showTranslation={showTranslation}
            currentRound={state.currentRound}
            totalRounds={totalRounds}
            videoUrl={videoUrl}
            currentTime={currentVideoTime}
            isWaitingForSlice={isWaitingForSlice}
          />
        </div>

        <div className="p-6 border-t bg-white flex items-center justify-center gap-6">
          {slices.length > 0 && (
            <>
              <button
                onClick={() => seekToSlice(Math.max(0, state.currentSliceIndex - 1))}
                disabled={state.currentSliceIndex === 0}
                className="px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
              >
                上一句
              </button>

              <button
                onClick={togglePause}
                className={`px-8 py-3 rounded-full font-bold text-lg shadow-md transition-all ${
                  isPaused
                    ? 'bg-green-600 text-white hover:bg-green-700 hover:shadow-lg'
                    : 'bg-red-500 text-white hover:bg-red-600 hover:shadow-lg'
                }`}
              >
                {isPaused ? '▶ 继续' : '⏸ 暂停'}
              </button>
              
              <button
                onClick={() => seekToSlice(Math.min(slices.length - 1, state.currentSliceIndex + 1))}
                disabled={state.currentSliceIndex === slices.length - 1}
                className="px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
              >
                下一句
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
