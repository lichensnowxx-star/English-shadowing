import { Slice } from './types';

export interface WordSlice {
  id: number;
  text: string;
  startTime: number;
  endTime: number;
}

export function parseSRT(srtContent: string): WordSlice[] {
  const blocks = srtContent.trim().split(/\n\s*\n/);
  
  interface Word { text: string; start: number; end: number }
  const words: Word[] = [];

  for (const block of blocks) {
    const lines = block.split('\n');
    if (lines.length >= 3) {
      const timeLine = lines[1];
      const textLines = lines.slice(2).join(' ')
        .replace(/\[.*?\]|\(.*?\)/g, '')
        .replace(/^[-\s]+|[-\s]+$/g, '')
        .trim();
        
      if (!textLines) continue;

      const timeMatch = timeLine.match(/(\d{2}):(\d{2}):(\d{2}),(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2}),(\d{3})/);
      if (timeMatch) {
        const start = parseInt(timeMatch[1]) * 3600 + parseInt(timeMatch[2]) * 60 + parseInt(timeMatch[3]) + parseInt(timeMatch[4]) / 1000;
        const end = parseInt(timeMatch[5]) * 3600 + parseInt(timeMatch[6]) * 60 + parseInt(timeMatch[7]) + parseInt(timeMatch[8]) / 1000;
        
        const blockWords = textLines.split(/\s+/);
        const wordDur = (end - start) / Math.max(1, blockWords.length);
        
        blockWords.forEach((w, idx) => {
          words.push({
            text: w,
            start: start + idx * wordDur,
            end: start + (idx + 1) * wordDur
          });
        });
      }
    }
  }

  const slices: WordSlice[] = [];
  if (words.length === 0) return slices;

  let currentWords: Word[] = [];
  let sliceId = 1;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];

    if (currentWords.length > 0) {
      const currentText = currentWords.map(w => w.text).join(' ');
      const duration = currentWords[currentWords.length - 1].end - currentWords[0].start;
      const charCount = currentText.length;

      const prevWord = currentWords[currentWords.length - 1];
      const endsWithSentenceMark = /[.!?]$/.test(prevWord.text);
      const endsWithComma = /,$/.test(prevWord.text);

      // 【核心修复】：只在真正的"从句连接词"前断句，移除所有介词
      const isClauseBreak = /^(and|but|because|so|although|while|however)$/i.test(word.text);

      // 断句规则调优：放宽连词切断的长度阈值，尽量保持原句完整
      const ruleA = endsWithSentenceMark && charCount > 15;
      const ruleB = endsWithComma && charCount > 40;
      const ruleC = charCount > 55 && isClauseBreak;
      const ruleD = charCount > 85 || duration > 8; // 绝对物理锁，超过85个字母必须切断

      if (ruleA || ruleB || ruleC || ruleD) {
        slices.push({
          id: sliceId++,
          text: currentText,
          startTime: currentWords[0].start,
          endTime: currentWords[currentWords.length - 1].end
        });
        currentWords = [];
      }
    }

    currentWords.push(word);
  }

  if (currentWords.length > 0) {
    slices.push({
      id: sliceId++,
      text: currentWords.map(w => w.text).join(' '),
      startTime: currentWords[0].start,
      endTime: currentWords[currentWords.length - 1].end
    });
  }

  return slices;
}

/**
 * 兼容旧版接口：解析 SRT 文件内容并返回标准 Slice 数组
 */
export function parseAndSliceSrt(srtContent: string): Slice[] {
  const wordSlices = parseSRT(srtContent);
  return wordSlices.map(ws => ({
    id: `slice-${ws.id}`,
    text: ws.text,
    startTime: ws.startTime,
    endTime: ws.endTime,
    duration: ws.endTime - ws.startTime,
  }));
}

/**
 * @deprecated 使用 parseSRT 替代
 */
export function parseSrtContent(srtContent: string) {
  // 为了保持向后兼容，返回模拟的 TranscriptItem 数组
  const slices = parseAndSliceSrt(srtContent);
  return slices.map(s => ({
    text: s.text,
    start: s.startTime,
    dur: s.duration,
  }));
}

/**
 * @deprecated 使用 parseSRT 替代
 */
export function createSemanticSlices() {
  // 此函数已废弃，新算法在 parseSRT 中自动完成
  return [];
}

/**
 * @deprecated 不再需要选项配置
 */
export interface SemanticSliceOptions {
  maxDuration?: number;
  minDuration?: number;
  maxLines?: number;
}
