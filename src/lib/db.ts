import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppSettings, Meeting } from '../types/meeting';

interface CadenceDB extends DBSchema {
  meetings: {
    key: string;
    value: Meeting;
  };
  audio: {
    key: string;
    value: Blob;
  };
}

const DB_NAME = 'cadence-meetings-v2';
const DB_VERSION = 1;
const SETTINGS_KEY = 'cadence_settings_v2';

export const DEFAULT_SETTINGS: AppSettings = {
  whisperModel: 'base',
  defaultLanguage: 'auto',
};

let dbPromise: Promise<IDBPDatabase<CadenceDB>> | null = null;

function getDB(): Promise<IDBPDatabase<CadenceDB>> {
  if (!dbPromise) {
    dbPromise = openDB<CadenceDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('meetings')) {
          db.createObjectStore('meetings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('audio')) {
          db.createObjectStore('audio');
        }
      },
    });
  }
  return dbPromise;
}

export function getSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      whisperModel: parsed.whisperModel === 'tiny' ? 'tiny' : 'base',
      defaultLanguage:
        parsed.defaultLanguage === 'english' || parsed.defaultLanguage === 'malay'
          ? parsed.defaultLanguage
          : 'auto',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): AppSettings {
  const clean: AppSettings = {
    whisperModel: settings.whisperModel === 'tiny' ? 'tiny' : 'base',
    defaultLanguage:
      settings.defaultLanguage === 'english' || settings.defaultLanguage === 'malay'
        ? settings.defaultLanguage
        : 'auto',
  };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors for settings
  }
  return clean;
}

export function buildSearchText(meeting: Meeting): string {
  const parts: string[] = [
    meeting.title,
    ...meeting.attendees,
    meeting.language,
    meeting.meetingDate,
  ];
  if (meeting.minutes) {
    parts.push(meeting.minutes.summary);
    for (const kp of meeting.minutes.keyPoints) parts.push(kp.text, kp.topic ?? '');
    for (const d of meeting.minutes.decisions) parts.push(d.text);
    for (const a of meeting.minutes.actionItems) parts.push(a.task, a.owner, a.dueDate);
    for (const q of meeting.minutes.openQuestions) parts.push(q.text);
  }
  for (const s of meeting.segments) parts.push(s.text);
  return parts.join(' ').toLowerCase();
}

export async function listMeetings(searchQuery?: string): Promise<Meeting[]> {
  const db = await getDB();
  const all = await db.getAll('meetings');
  const sorted = all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const trimmed = searchQuery?.trim().toLowerCase() ?? '';
  if (!trimmed) return sorted;

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  return sorted.filter((meeting) => {
    const haystack = buildSearchText(meeting);
    return tokens.every((token) => haystack.includes(token));
  });
}

export async function getMeeting(id: string): Promise<Meeting | undefined> {
  const db = await getDB();
  return db.get('meetings', id);
}

export async function saveMeeting(meeting: Meeting): Promise<Meeting> {
  const db = await getDB();
  const updated: Meeting = {
    ...meeting,
    updatedAt: new Date().toISOString(),
  };
  await db.put('meetings', updated);
  return updated;
}

export async function saveMeetingAudio(id: string, blob: Blob): Promise<void> {
  const db = await getDB();
  await db.put('audio', blob, id);
}

export async function getMeetingAudio(id: string): Promise<Blob | undefined> {
  const db = await getDB();
  return db.get('audio', id);
}

export async function deleteMeeting(id: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['meetings', 'audio'], 'readwrite');
  await Promise.all([
    tx.objectStore('meetings').delete(id),
    tx.objectStore('audio').delete(id),
    tx.done,
  ]);
}

export async function clearAllMeetings(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['meetings', 'audio'], 'readwrite');
  await Promise.all([
    tx.objectStore('meetings').clear(),
    tx.objectStore('audio').clear(),
    tx.done,
  ]);
}

export interface StorageSummary {
  meetingCount: number;
  audioBytes: number;
}

export async function getStorageSummary(): Promise<StorageSummary> {
  const db = await getDB();
  const tx = db.transaction(['meetings', 'audio'], 'readonly');
  const meetingCount = await tx.objectStore('meetings').count();
  let audioBytes = 0;
  let cursor = await tx.objectStore('audio').openCursor();
  while (cursor) {
    audioBytes += cursor.value?.size ?? 0;
    cursor = await cursor.continue();
  }
  await tx.done;
  return { meetingCount, audioBytes };
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
