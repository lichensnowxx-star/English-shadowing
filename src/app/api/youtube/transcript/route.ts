import { NextRequest, NextResponse } from 'next/server';
import { YoutubeTranscript } from 'youtube-transcript';
import { SubtitleSlicer } from '@/lib/subtitle-slicer';
import { sampleTranscript, sampleSlices } from '@/lib/sample-data';
import { TranscriptItem } from '@/lib/types';

function extractVideoId(url: string): string | null {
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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');
    const useDemo = searchParams.get('demo') === 'true';
    
    // 只有在明确请求 demo 模式时才返回演示数据
    if (useDemo) {
      return NextResponse.json({
        success: true,
        transcript: sampleTranscript,
        slices: sampleSlices,
        videoId: 'demo',
        isDemo: true,
      });
    }
    
    if (!url) {
      return NextResponse.json(
        { success: false, error: 'URL is required' },
        { status: 400 }
      );
    }
    
    const videoId = extractVideoId(url);
    
    if (!videoId) {
      return NextResponse.json(
        { success: false, error: 'Invalid YouTube URL' },
        { status: 400 }
      );
    }
    
    try {
      const rawTranscript = await YoutubeTranscript.fetchTranscript(videoId);
      
      interface RawTranscriptItem {
        text: string;
        offset: number;
        duration: number;
      }
      
      const formattedTranscript: TranscriptItem[] = rawTranscript.map((item: RawTranscriptItem) => ({
        text: item.text,
        start: item.offset / 1000,
        dur: item.duration / 1000,
      }));
      
      const slicer = new SubtitleSlicer(formattedTranscript);
      const slices = slicer.slice();
      
      return NextResponse.json({
        success: true,
        transcript: formattedTranscript,
        slices,
        videoId,
      });
    } catch (fetchError) {
      console.error('Failed to fetch real transcript:', fetchError);
      
      // 真实抓取失败时返回错误，不要返回模拟数据
      return NextResponse.json(
        { success: false, error: '无法获取真实字幕' },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Unexpected error in transcript API:', error);
    
    // 意外错误时也返回错误，不要返回模拟数据
    return NextResponse.json(
      { success: false, error: '服务器内部错误' },
      { status: 500 }
    );
  }
}
