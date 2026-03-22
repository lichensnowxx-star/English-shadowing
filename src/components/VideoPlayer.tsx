'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import YouTube, { YouTubeEvent, YouTubePlayer } from 'react-youtube';

interface VideoPlayerProps {
  url: string;
  onTimeUpdate: (currentTime: number) => void;
  onEnded: () => void;
  isPlaying: boolean;
  startAt?: number;
  endAt?: number;
}

export function VideoPlayer({ url, onTimeUpdate, onEnded, isPlaying, startAt, endAt }: VideoPlayerProps) {
  const [player, setPlayer] = useState<YouTubePlayer | null>(null);
  const [isReady, setIsReady] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onEndedRef = useRef(onEnded);
  const endAtRef = useRef(endAt);
  const startAtRef = useRef(startAt);

  // 保持 refs 最新，避免 useEffect 依赖变化导致定时器重建
  useEffect(() => {
    isPlayingRef.current = isPlaying;
    onTimeUpdateRef.current = onTimeUpdate;
    onEndedRef.current = onEnded;
    endAtRef.current = endAt;
    startAtRef.current = startAt;
  });

  // 解析 Video ID
  const extractVideoId = useCallback((url: string) => {
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/);
    return match ? match[1] : null;
  }, []);
  
  const videoId = extractVideoId(url);

  // 播放器准备完毕
  const handleReady = useCallback((event: YouTubeEvent) => {
    if (event.target) {
      setPlayer(event.target);
      setIsReady(true);
    }
  }, []);

  // 核心状态同步逻辑 (包含安全校验)
  useEffect(() => {
    if (!player || !isReady) return;

    // 使用 try-catch 包裹所有 player API 调用
    const safePlayerCall = (fn: () => void) => {
      try {
        fn();
      } catch (error) {
        console.warn('YouTube Player API call failed:', error);
      }
    };

    if (isPlaying) {
      // 避免重复 Seek 导致卡顿
      safePlayerCall(() => {
        const currentTime = player.getCurrentTime() || 0;
        if (startAt !== undefined && Math.abs(currentTime - startAt) > 0.5) {
          player.seekTo(startAt, true);
        }
      });
      
      // 确保调用时不崩溃
      safePlayerCall(() => {
        if (typeof player.playVideo === 'function') {
          player.playVideo();
        }
      });
    } else {
      safePlayerCall(() => {
        if (typeof player.pauseVideo === 'function') {
          player.pauseVideo();
        }
      });
    }
  }, [isPlaying, startAt, player, isReady]);

  // 轮询获取时间戳 - 使用 ref 避免依赖变化导致定时器重建
  useEffect(() => {
    if (!player || !isReady) return;

    // 清除旧定时器
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    // 只有在播放时才启动定时器
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        try {
          if (player && typeof player.getCurrentTime === 'function') {
            const currentTime = player.getCurrentTime();
            if (typeof currentTime === 'number' && !isNaN(currentTime)) {
              // 使用 ref 调用回调，避免依赖变化
              onTimeUpdateRef.current(currentTime);
              
              // 检查是否到达 endAt
              const endAtValue = endAtRef.current;
              if (endAtValue !== undefined && currentTime >= endAtValue) {
                safePause(player);
                onEndedRef.current();
              }
            }
          }
        } catch {
          // 忽略轮询中的偶发错误
        }
      }, 100);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, player, isReady]); // 仅依赖 isPlaying, player, isReady

  // 安全的暂停函数
  const safePause = (p: YouTubePlayer) => {
    try {
      if (p && typeof p.pauseVideo === 'function') {
        p.pauseVideo();
      }
    } catch {
      // 忽略错误
    }
  };

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  if (!videoId) return <div className="bg-gray-200 w-full h-full flex items-center justify-center">无效的视频链接</div>;

  return (
    <div className="w-full h-full rounded-lg overflow-hidden shadow-lg border border-gray-200">
      <YouTube
        videoId={videoId}
        onReady={handleReady}
        onEnd={onEnded}
        opts={{
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 0,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
          },
        }}
        className="w-full h-full"
      />
    </div>
  );
}
