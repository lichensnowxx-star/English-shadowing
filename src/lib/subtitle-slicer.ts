import { Slice, TranscriptItem } from './types';

export class SubtitleSlicer {
  // 语义优先：最大时长放宽到 10 秒
  private readonly MAX_DURATION = 10;
  private readonly MIN_DURATION = 2;

  constructor(private rawTranscript: TranscriptItem[]) {}

  public slice(): Slice[] {
    // 第一步：合并相邻的短句（时间间隔小于 0.5 秒）
    const merged = this.mergeAdjacentItems(this.rawTranscript);
    // 第二步：按语义边界（结束标点）合并成完整句子
    const semanticSlices = this.mergeBySentenceBoundaries(merged);
    // 第三步：对超长句子进行智能降级分割
    const durationValidated = this.enforceMaxDuration(semanticSlices);
    return durationValidated;
  }

  private mergeAdjacentItems(items: TranscriptItem[]): TranscriptItem[] {
    if (items.length === 0) return [];

    const result: TranscriptItem[] = [];
    let current = { ...items[0] };

    for (let i = 1; i < items.length; i++) {
      const item = items[i];
      const gap = item.start - (current.start + current.dur);

      if (gap < 0.5) {
        current.text = current.text + ' ' + item.text;
        current.dur = item.start + item.dur - current.start;
      } else {
        result.push(current);
        current = { ...item };
      }
    }

    result.push(current);
    return result;
  }

  /**
   * 核心改进：按语义边界合并
   * 遍历所有字幕行，将没有结束标点的行与下一行合并，直到遇到结束标点
   * 形成一个完整的"语义长句"
   */
  private mergeBySentenceBoundaries(items: TranscriptItem[]): Slice[] {
    const slices: Slice[] = [];
    const sentenceEndRegex = /[.!?。！？]$/;

    let currentGroup: TranscriptItem[] = [];

    for (const item of items) {
      currentGroup.push(item);

      const combinedText = currentGroup.map(g => g.text).join(' ');
      const combinedDuration = currentGroup[currentGroup.length - 1].start + 
                               currentGroup[currentGroup.length - 1].dur - 
                               currentGroup[0].start;

      // 如果当前文本以结束标点结尾，或者累计时长已经超过 10 秒，则形成一个切片
      if (sentenceEndRegex.test(item.text.trim()) || combinedDuration >= this.MAX_DURATION) {
        slices.push({
          id: `semantic-${slices.length}`,
          text: combinedText.trim(),
          startTime: currentGroup[0].start,
          endTime: currentGroup[currentGroup.length - 1].start + currentGroup[currentGroup.length - 1].dur,
          duration: combinedDuration,
        });
        currentGroup = [];
      }
    }

    // 处理剩余未闭合的组
    if (currentGroup.length > 0) {
      const combinedText = currentGroup.map(g => g.text).join(' ');
      const combinedDuration = currentGroup[currentGroup.length - 1].start + 
                               currentGroup[currentGroup.length - 1].dur - 
                               currentGroup[0].start;
      slices.push({
        id: `semantic-${slices.length}`,
        text: combinedText.trim(),
        startTime: currentGroup[0].start,
        endTime: currentGroup[currentGroup.length - 1].start + currentGroup[currentGroup.length - 1].dur,
        duration: combinedDuration,
      });
    }

    return slices;
  }

  /**
   * 智能降级分割
   * 只有当语义长句超过 10 秒时，才允许在逗号或连词处进行安全分割
   * 绝对不允许在没有标点的地方根据时间生硬切断！
   */
  private enforceMaxDuration(slices: Slice[]): Slice[] {
    const result: Slice[] = [];

    for (const slice of slices) {
      if (slice.duration <= this.MAX_DURATION) {
        // 时长在限制内，保持完整语义
        result.push({ ...slice, id: `valid-${result.length}` });
      } else {
        // 超过 10 秒，尝试智能分割
        const splitByComma = this.splitByComma(slice);
        const allValid = splitByComma.every(s => s.duration <= this.MAX_DURATION);

        if (allValid && splitByComma.length > 1) {
          // 逗号分割成功，且每段都符合时长限制
          splitByComma.forEach((s) => {
            result.push({ ...s, id: `comma-${result.length}` });
          });
        } else {
          // 尝试连词分割
          const splitByConjunction = this.splitByConjunction(slice);
          const conjunctionValid = splitByConjunction.every(s => s.duration <= this.MAX_DURATION);

          if (conjunctionValid && splitByConjunction.length > 1) {
            splitByConjunction.forEach((s) => {
              result.push({ ...s, id: `conj-${result.length}` });
            });
          } else {
            // 即使无法分割，也保持原句完整性，不强制时间切分
            // 这是语义优先原则的核心：宁长勿断
            result.push({ ...slice, id: `keep-${result.length}` });
          }
        }
      }
    }

    return result;
  }

  private splitByComma(slice: Slice): Slice[] {
    const result: Slice[] = [];
    const commaRegex = /[,，]/;
    const parts: { text: string; startChar: number }[] = [];
    let currentStart = 0;

    for (let i = 0; i < slice.text.length; i++) {
      if (commaRegex.test(slice.text[i])) {
        const text = slice.text.slice(currentStart, i + 1).trim();
        if (text) {
          parts.push({ text, startChar: currentStart });
        }
        currentStart = i + 1;
      }
    }

    if (currentStart < slice.text.length) {
      const text = slice.text.slice(currentStart).trim();
      if (text) {
        parts.push({ text, startChar: currentStart });
      }
    }

    if (parts.length <= 1) {
      return [slice];
    }

    const totalChars = slice.text.length;
    parts.forEach((part) => {
      const charRatio = part.text.length / totalChars;
      const startTime = slice.startTime + (slice.duration * part.startChar / totalChars);
      const duration = slice.duration * charRatio;

      result.push({
        id: `${slice.id}-comma`,
        text: part.text,
        startTime,
        endTime: startTime + duration,
        duration,
      });
    });

    return result;
  }

  private splitByConjunction(slice: Slice): Slice[] {
    const result: Slice[] = [];
    // 扩展连词列表，包含更多语义分割点
    const conjunctionRegex = /\b(and|but|or|so|because|however|therefore|then|when|where|if|though|although|while|since|unless|although|even though|as if|as though)\b/gi;
    const parts: { text: string; startChar: number }[] = [];
    let currentStart = 0;
    let match;

    while ((match = conjunctionRegex.exec(slice.text)) !== null) {
      const text = slice.text.slice(currentStart, match.index).trim();
      if (text) {
        parts.push({ text, startChar: currentStart });
      }
      currentStart = match.index;
    }

    if (currentStart < slice.text.length) {
      const text = slice.text.slice(currentStart).trim();
      if (text) {
        parts.push({ text, startChar: currentStart });
      }
    }

    if (parts.length <= 1) {
      return [slice];
    }

    const totalChars = slice.text.length;
    parts.forEach((part) => {
      const charRatio = part.text.length / totalChars;
      const startTime = slice.startTime + (slice.duration * part.startChar / totalChars);
      const duration = slice.duration * charRatio;

      result.push({
        id: `${slice.id}-conj`,
        text: part.text,
        startTime,
        endTime: startTime + duration,
        duration,
      });
    });

    return result;
  }
}
