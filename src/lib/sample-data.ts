import { TranscriptItem, Slice } from './types';

export const sampleTranscript: TranscriptItem[] = [
  { text: "Hi, I'm Taylor.", start: 0, dur: 2.5 },
  { text: "Thank you so much for having me here today.", start: 2.5, dur: 3.5 },
  { text: "This is such an incredible honor.", start: 6.0, dur: 2.0 },
  { text: "I'd like to start by saying something.", start: 8.0, dur: 2.5 },
  { text: "Life can be really challenging sometimes.", start: 10.5, dur: 3.0 },
  { text: "But you know what makes it better?", start: 13.5, dur: 2.5 },
  { text: "Music, friends, and never giving up.", start: 16.0, dur: 3.0 },
  { text: "So let's keep going, together.", start: 19.0, dur: 2.5 },
];

export const sampleSlices: Slice[] = [
  {
    id: 'demo-1',
    text: "Hi, I'm Taylor.",
    startTime: 0,
    endTime: 2.5,
    duration: 2.5,
    translation: '大家好，我是泰勒。'
  },
  {
    id: 'demo-2',
    text: 'Thank you so much for having me here today.',
    startTime: 2.5,
    endTime: 6.0,
    duration: 3.5,
    translation: '非常感谢今天邀请我来这里。'
  },
  {
    id: 'demo-3',
    text: 'This is such an incredible honor.',
    startTime: 6.0,
    endTime: 8.0,
    duration: 2.0,
    translation: '这真是莫大的荣幸。'
  },
  {
    id: 'demo-4',
    text: "I'd like to start by saying something.",
    startTime: 8.0,
    endTime: 10.5,
    duration: 2.5,
    translation: '首先我想说一些话。'
  },
  {
    id: 'demo-5',
    text: 'Life can be really challenging sometimes.',
    startTime: 10.5,
    endTime: 13.5,
    duration: 3.0,
    translation: '生活有时真的很有挑战性。'
  },
  {
    id: 'demo-6',
    text: 'But you know what makes it better?',
    startTime: 13.5,
    endTime: 16.0,
    duration: 2.5,
    translation: '但你知道什么让它变得更好吗？'
  },
  {
    id: 'demo-7',
    text: 'Music, friends, and never giving up.',
    startTime: 16.0,
    endTime: 19.0,
    duration: 3.0,
    translation: '音乐、朋友，还有永不放弃。'
  },
  {
    id: 'demo-8',
    text: "So let's keep going, together.",
    startTime: 19.0,
    endTime: 21.5,
    duration: 2.5,
    translation: '所以让我们一起继续前进。'
  },
];
