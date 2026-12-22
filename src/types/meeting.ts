export type WhisperModelSize = 'base' | 'tiny';

export type TranscriptionLanguage = 'auto' | 'english' | 'malay';

export type MeetingStatus =
  | 'queued'
  | 'decoding'
  | 'loading-model'
  | 'transcribing'
  | 'generating'
  | 'completed'
  | 'failed';

export interface TranscriptSegment {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface KeyPoint {
  id: string;
  text: string;
  timestamp: number;
  topic?: string;
}

export interface Decision {
  id: string;
  text: string;
  timestamp?: number;
}

export interface ActionItem {
  id: string;
  done: boolean;
  task: string;
  owner: string;
  dueDate: string;
  timestamp?: number;
}

export interface OpenQuestion {
  id: string;
  text: string;
  timestamp?: number;
}

export interface MeetingMinutes {
  summary: string;
  keyPoints: KeyPoint[];
  decisions: Decision[];
  actionItems: ActionItem[];
  openQuestions: OpenQuestion[];
  generatedAt: string;
}

export interface Meeting {
  id: string;
  title: string;
  meetingDate: string;
  createdAt: string;
  updatedAt: string;
  duration: number;
  attendees: string[];
  language: TranscriptionLanguage;
  modelUsed: WhisperModelSize;
  status: MeetingStatus;
  error?: string;
  transcriptDirty?: boolean;
  segments: TranscriptSegment[];
  minutes: MeetingMinutes | null;
}

export interface AppSettings {
  whisperModel: WhisperModelSize;
  defaultLanguage: TranscriptionLanguage;
}

export interface WorkerProgressEvent {
  stage: 'loading-model' | 'transcribing';
  progress?: number;
  file?: string;
  message: string;
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
