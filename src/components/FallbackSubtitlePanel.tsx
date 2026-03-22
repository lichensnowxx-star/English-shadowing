'use client';

import { useState, useRef, useCallback } from 'react';
import { Slice } from '@/lib/types';
import { parseAndSliceSrt } from '@/lib/srt-parser';

interface FallbackSubtitlePanelProps {
  videoUrl: string;
  onSubtitlesLoaded: (slices: Slice[]) => void;
}

export function FallbackSubtitlePanel({ videoUrl, onSubtitlesLoaded }: FallbackSubtitlePanelProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openDownSub = useCallback(() => {
    if (!videoUrl) return;
    window.open(`https://downsub.com/?url=${encodeURIComponent(videoUrl)}`, '_blank');
  }, [videoUrl]);

  const processFile = useCallback((file: File) => {
    if (!file.name.endsWith('.srt')) {
      alert('请上传 .srt 格式的字幕文件');
      return;
    }

    setIsLoading(true);
    
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        if (!content) {
          throw new Error('文件内容为空');
        }

        // 使用新的单词级时间戳插值算法解析 SRT
        const slices = parseAndSliceSrt(content);

        if (slices.length === 0) {
          throw new Error('未能解析出有效的字幕数据，请检查文件内容');
        }

        onSubtitlesLoaded(slices);
        alert(`成功加载 ${slices.length} 个练习切片！\n已自动过滤 [Music] 等无效标签，并优化断句。`);
      } catch (error) {
        console.error('Error parsing SRT:', error);
        alert(`解析字幕失败: ${error instanceof Error ? error.message : '未知错误'}`);
      } finally {
        setIsLoading(false);
      }
    };

    reader.onerror = () => {
      alert('读取文件失败');
      setIsLoading(false);
    };

    reader.readAsText(file);
  }, [onSubtitlesLoaded]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    // 重置 input 以便可以重复选择同一文件
    e.target.value = '';
  }, [processFile]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file) {
      processFile(file);
    }
  }, [processFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 space-y-6">
      <div className="text-center">
        <div className="text-4xl mb-2">📥</div>
        <h3 className="text-lg font-semibold text-gray-800">自动抓取字幕失败</h3>
        <p className="text-sm text-gray-500 mt-1">您可以通过以下方式获取字幕</p>
      </div>

      {/* 快捷跳转下载按钮 */}
      <div className="space-y-2">
        <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">方案一：自动下载</p>
        <button
          onClick={openDownSub}
          disabled={!videoUrl || isLoading}
          className="w-full bg-gradient-to-r from-blue-500 to-blue-600 text-white py-3 px-4 rounded-lg hover:from-blue-600 hover:to-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2"
        >
          <span>🌐</span>
          <span>获取第三方字幕</span>
          <span className="text-xs opacity-75">(新窗口打开)</span>
        </button>
        <p className="text-xs text-gray-400 text-center">
          将自动跳转到 downsub.com，下载 SRT 文件后返回此处上传
        </p>
      </div>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200"></div>
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-white px-2 text-gray-400">或者</span>
        </div>
      </div>

      {/* SRT 文件上传区 */}
      <div className="space-y-2">
        <p className="text-xs text-gray-400 uppercase tracking-wider font-medium">方案二：上传字幕文件</p>
        <div
          onClick={handleClick}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`
            relative border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
            transition-all duration-200 ease-in-out
            ${isDragging 
              ? 'border-blue-500 bg-blue-50 scale-[1.02]' 
              : 'border-gray-300 hover:border-gray-400 hover:bg-gray-50'
            }
            ${isLoading ? 'opacity-50 pointer-events-none' : ''}
          `}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".srt"
            onChange={handleFileChange}
            className="hidden"
          />
          
          {isLoading ? (
            <div className="space-y-2">
              <div className="animate-spin text-3xl">⏳</div>
              <p className="text-sm text-gray-600">正在解析字幕...</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-4xl">📁</div>
              <div>
                <p className="text-sm font-medium text-gray-700">
                  点击上传或拖拽 SRT 文件至此
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  支持 .srt 格式的字幕文件
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 提示信息 */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-700">
        <p className="font-medium mb-1">💡 使用提示：</p>
        <ul className="space-y-1 list-disc list-inside">
          <li>在 downsub.com 粘贴视频链接并下载英文字幕</li>
          <li>将下载的 .srt 文件拖拽到上方区域</li>
          <li>系统会自动解析并切分为练习片段</li>
          <li>自动过滤 [Music]、[Laughter] 等无效标签</li>
          <li>采用单词级时间戳插值，断句更自然</li>
        </ul>
      </div>
    </div>
  );
}
