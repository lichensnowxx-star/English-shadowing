export interface TranscriptItem {
  text: string;
  start: number;
  dur: number;
}

export function extractVideoId(url: string): string | null {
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

export async function fetchYouTubeTranscript(videoId: string): Promise<TranscriptItem[]> {
  try {
    const response = await fetch(`https://www.youtube.com/get_video_info?video_id=${videoId}`);
    const text = await response.text();
    
    const params = new URLSearchParams(text);
    const playerResponse = params.get('player_response');
    
    if (!playerResponse) {
      throw new Error('No player response found');
    }
    
    const playerJson = JSON.parse(playerResponse);
    const captions = playerJson.captions;
    
    if (!captions) {
      throw new Error('No captions available for this video');
    }
    
    const captionTracks = captions.playerCaptionsTracklistRenderer.captionTracks;
    
    if (!captionTracks || captionTracks.length === 0) {
      throw new Error('No caption tracks found');
    }
    
    interface CaptionTrack {
      languageCode: string;
      baseUrl: string;
    }
    
    interface TranscriptEvent {
      segs?: { utf8: string }[];
      tStartMs: number;
      dDurationMs: number;
    }
    
    const enTrack = captionTracks.find((track: CaptionTrack) => 
      track.languageCode === 'en' || track.languageCode.startsWith('en-')
    ) || captionTracks[0];
    
    const transcriptUrl = enTrack.baseUrl + '&fmt=json3';
    
    const transcriptResponse = await fetch(transcriptUrl);
    const transcriptJson = await transcriptResponse.json();
    
    const events: TranscriptEvent[] = transcriptJson.events || [];
    
    return events
      .filter((event) => event.segs && event.segs.length > 0)
      .map((event) => ({
        text: event.segs!.map((seg) => seg.utf8).join(' ').trim(),
        start: event.tStartMs / 1000,
        dur: event.dDurationMs / 1000,
      }))
      .filter((item) => item.text.length > 0);
      
  } catch (error) {
    console.error('Error fetching YouTube transcript:', error);
    throw error;
  }
}
