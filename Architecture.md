# 英语影子跟读练习系统 - 技术架构文档

## 1. 技术栈概览

- **前端框架**：Next.js (App Router)
- **UI 库**：React 18+
- **类型系统**：TypeScript
- **样式方案**：Tailwind CSS
- **后端/数据库**：Supabase
- **视频处理**：youtube-transcript（或类似库）

---

## 2. Supabase 数据库设计

### 2.1 数据库表结构

#### 2.1.1 users 表（用户表）
```sql
CREATE TABLE users (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIME ZONE 'utc'::text, NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIME ZONE 'utc'::text, NOW() NOT NULL,
  username TEXT,
  email TEXT
);

-- 启用行级安全策略
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile" 
  ON users FOR SELECT 
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" 
  ON users FOR UPDATE 
  USING (auth.uid() = id);
```

#### 2.1.2 videos 表（视频表）
```sql
CREATE TABLE videos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIME ZONE 'utc'::text, NOW() NOT NULL,
  user_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  url TEXT NOT NULL,
  title TEXT,
  platform TEXT DEFAULT 'youtube',
  slices JSONB,
  total_slices INTEGER
);

-- 启用行级安全策略
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own videos" 
  ON videos FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own videos" 
  ON videos FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own videos" 
  ON videos FOR UPDATE 
  USING (auth.uid() = user_id);
```

#### 2.1.3 notes 表（笔记表）
```sql
CREATE TABLE notes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIME ZONE 'utc'::text, NOW() NOT NULL,
  user_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  video_id UUID REFERENCES videos ON DELETE CASCADE NOT NULL,
  timestamp REAL NOT NULL,
  content TEXT NOT NULL,
  slice_id TEXT
);

-- 索引
CREATE INDEX idx_notes_video_id ON notes(video_id);
CREATE INDEX idx_notes_user_id ON notes(user_id);

-- 启用行级安全策略
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notes" 
  ON notes FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own notes" 
  ON notes FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own notes" 
  ON notes FOR UPDATE 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own notes" 
  ON notes FOR DELETE 
  USING (auth.uid() = user_id);
```

#### 2.1.4 user_progress 表（用户进度表）
```sql
CREATE TYPE slice_status AS ENUM ('untouched', 'practicing', 'mastered');

CREATE TABLE user_progress (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIME ZONE 'utc'::text, NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIME ZONE 'utc'::text, NOW() NOT NULL,
  user_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  video_id UUID REFERENCES videos ON DELETE CASCADE NOT NULL,
  slice_id TEXT NOT NULL,
  status slice_status DEFAULT 'untouched',
  rounds_completed INTEGER DEFAULT 0,
  last_practiced_at TIMESTAMP WITH TIME ZONE
);

-- 索引
CREATE INDEX idx_progress_video_slice ON user_progress(video_id, slice_id);
CREATE INDEX idx_progress_user_id ON user_progress(user_id);

-- 启用行级安全策略
ALTER TABLE user_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own progress" 
  ON user_progress FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own progress" 
  ON user_progress FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own progress" 
  ON user_progress FOR UPDATE 
  USING (auth.uid() = user_id);
```

---

## 3. Next.js API 路由规划

### 3.1 目录结构
```
app/
├── api/
│   ├── youtube/
│   │   └── transcript/
│   │       └── route.ts       # 抓取YouTube字幕
│   ├── videos/
│   │   ├── route.ts            # 创建/获取视频
│   │   └── [id]/
│   │       └── route.ts        # 更新/删除视频
│   ├── notes/
│   │   ├── route.ts            # 创建/获取笔记
│   │   └── [id]/
│   │       └── route.ts        # 更新/删除笔记
│   └── progress/
│       └── route.ts            # 更新学习进度
└── page.tsx                      # 主页面
```

### 3.2 API 路由详细设计

#### 3.2.1 GET /api/youtube/transcript
**功能**：抓取YouTube视频字幕
**请求参数**：
```typescript
interface GetTranscriptRequest {
  url: string;
}
```
**响应**：
```typescript
interface TranscriptItem {
  text: string;
  start: number;
  dur: number;
}

interface GetTranscriptResponse {
  success: boolean;
  transcript: TranscriptItem[];
  videoTitle?: string;
}
```

#### 3.2.2 POST /api/videos
**功能**：创建新视频记录
**请求体**：
```typescript
interface CreateVideoRequest {
  url: string;
  title?: string;
  slices: Slice[];
}
```
**响应**：
```typescript
interface CreateVideoResponse {
  success: boolean;
  video: Video;
}
```

#### 3.2.3 GET /api/videos/[id]
**功能**：获取特定视频详情
**响应**：
```typescript
interface GetVideoResponse {
  success: boolean;
  video: Video;
  notes?: Note[];
  progress?: UserProgress[];
}
```

#### 3.2.4 POST /api/notes
**功能**：添加笔记
**请求体**：
```typescript
interface CreateNoteRequest {
  videoId: string;
  timestamp: number;
  content: string;
  sliceId?: string;
}
```

#### 3.2.5 PUT /api/progress
**功能**：更新学习进度
**请求体**：
```typescript
interface UpdateProgressRequest {
  videoId: string;
  sliceId: string;
  status: 'untouched' | 'practicing' | 'mastered';
  roundsCompleted: number;
}
```

---

## 4. 核心组件设计

### 4.1 状态机设计

#### 4.1.1 练习状态枚举
```typescript
type PracticePhase = 'idle' | 'playing' | 'shadowing' | 'transitioning';

type PracticeState = {
  currentSliceIndex: number;
  currentRound: number;
  phase: PracticePhase;
  countdown: number;
  isPlaying: boolean;
};
```

#### 4.1.2 核心状态机 Hook - useShadowingPractice
```typescript
interface UseShadowingPracticeOptions {
  slices: Slice[];
  onSliceComplete?: (sliceId: string, round: number) => void;
  onRoundComplete?: (sliceId: string) => void;
}

function useShadowingPractice(options: UseShadowingPracticeOptions) {
  const { slices, onSliceComplete, onRoundComplete } = options;
  
  const [state, setState] = useState<PracticeState>({
    currentSliceIndex: 0,
    currentRound: 1,
    phase: 'idle',
    countdown: 0,
    isPlaying: false,
  });

  const currentSlice = slices[state.currentSliceIndex];

  // 核心状态转换逻辑
  const startPractice = () => { /* ... */ };
  const skipPause = () => { /* ... */ };
  const seekToSlice = (index: number) => { /* ... */ };

  return {
    state,
    currentSlice,
    startPractice,
    skipPause,
    seekToSlice,
  };
}
```

### 4.2 组件层级结构
```
App/
├── layout.tsx                    # 根布局
├── page.tsx                      # 主页
└── components/
    ├── VideoPlayer.tsx           # 视频播放器（左侧）
    ├── URLInput.tsx              # URL输入组件
    ├── TranslationToggle.tsx     # 翻译开关
    ├── ShadowingArea.tsx         # 跟读区域（右侧）
    ├── SubtitleDisplay.tsx       # 字幕显示组件
    ├── PracticeControls.tsx      # 练习控制（跳过按钮等）
    ├── NoteInput.tsx             # 笔记输入组件
    ├── NotesList.tsx             # 笔记列表
    └── ProgressIndicator.tsx     # 进度指示器
```

### 4.3 核心组件详细设计

#### 4.3.1 VideoPlayer 组件
**职责**：
- 嵌入YouTube播放器
- 监听播放进度
- 控制播放/暂停
- 跳转到指定时间戳

**Props**：
```typescript
interface VideoPlayerProps {
  url: string;
  onTimeUpdate: (currentTime: number) => void;
  onEnded?: () => void;
  isPlaying: boolean;
  seekTo?: number;
}
```

#### 4.3.2 ShadowingArea 组件
**职责**：
- 显示巨型字幕
- 根据练习状态改变颜色
- 显示翻译（可选）
- 显示倒计时

**Props**：
```typescript
interface ShadowingAreaProps {
  slice: Slice;
  phase: PracticePhase;
  countdown?: number;
  showTranslation: boolean;
}
```

#### 4.3.3 SubtitleSlicer 工具类
**职责**：
- 合并原始字幕片段
- 按语义（标点符号）切片
- 强制执行6秒时长限制
- 按逗号或时间比例分割过长片段

**实现**：
```typescript
class SubtitleSlicer {
  private readonly MAX_DURATION = 6; // 秒

  constructor(private rawTranscript: TranscriptItem[]) {}

  public slice(): Slice[] {
    const merged = this.mergeAdjacentItems(this.rawTranscript);
    const semanticSlices = this.splitBySemantics(merged);
    const durationValidated = this.enforceMaxDuration(semanticSlices);
    return durationValidated;
  }

  private mergeAdjacentItems(items: TranscriptItem[]): TranscriptItem[] {
    // 合并相邻的字幕片段
  }

  private splitBySemantics(items: TranscriptItem[]): Slice[] {
    // 按句号、问号、感叹号等分割
  }

  private enforceMaxDuration(slices: Slice[]): Slice[] {
    // 确保每个切片不超过6秒
    // 过长则按逗号或时间比例分割
  }

  private splitByComma(slice: Slice): Slice[] {
    // 按逗号分割
  }

  private splitByTime(slice: Slice, numParts: number): Slice[] {
    // 按时间比例均匀分割
  }
}
```

---

## 5. 数据流设计

### 5.1 整体数据流
```
用户输入URL 
  → 前端调用 /api/youtube/transcript 
  → 后端抓取字幕 
  → SubtitleSlicer 处理切片 
  → 调用 /api/videos 保存 
  → 显示在界面上 
  → 用户开始练习 
  → 状态机控制播放/跟读循环 
  → 更新进度到 /api/progress
```

### 5.2 实时同步机制
- 使用 React Context 或 Zustand 管理全局状态
- 视频播放器通过 `onTimeUpdate` 回调同步当前时间
- 当前切片通过 `useEffect` 监听时间变化自动切换

---

## 6. 预留扩展接口

### 6.1 多平台支持
抽象 `VideoPlatformTranscriptFetcher` 接口：
```typescript
interface TranscriptFetcher {
  fetch(url: string): Promise<TranscriptItem[]>;
  getVideoId(url: string): string;
  isSupported(url: string): boolean;
}

class YouTubeTranscriptFetcher implements TranscriptFetcher { /* ... */ }
class BilibiliTranscriptFetcher implements TranscriptFetcher { /* ... */ } // 预留
```

### 6.2 翻译服务
预留翻译 API 接口，未来可集成：
- Google Translate
- DeepL
- 其他翻译服务
