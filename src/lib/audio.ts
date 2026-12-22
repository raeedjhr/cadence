export const AMI_SAMPLE_URL =
  'https://huggingface.co/datasets/superlinked/sie-task-evidence/resolve/main/speech-to-text/inputs/audio/ami-project-finance.mp3';

export const TARGET_SAMPLE_RATE = 16000;

export async function decodeAudioToMono16k(
  blob: Blob,
): Promise<{ samples: Float32Array; duration: number }> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const decodeCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
  } catch {
    throw new Error(
      'This browser could not decode the audio file. Please try an MP3, WAV, M4A, or WebM recording.',
    );
  } finally {
    await decodeCtx.close().catch(() => {});
  }

  const duration = decoded.duration;
  if (!Number.isFinite(duration) || duration <= 0.1) {
    throw new Error('Audio recording is too short to transcribe.');
  }

  const frameCount = Math.max(1, Math.ceil(duration * TARGET_SAMPLE_RATE));
  const offlineCtx = new OfflineAudioContext(1, frameCount, TARGET_SAMPLE_RATE);
  const source = offlineCtx.createBufferSource();
  source.buffer = decoded;
  source.connect(offlineCtx.destination);
  source.start(0);

  const resampled = await offlineCtx.startRendering();
  const mono = new Float32Array(resampled.length);
  const channelData = resampled.getChannelData(0);

  let maxAbs = 0;
  for (let i = 0; i < channelData.length; i++) {
    const val = channelData[i];
    mono[i] = val;
    const abs = Math.abs(val);
    if (abs > maxAbs) maxAbs = abs;
  }

  if (maxAbs < 5e-4) {
    throw new Error(
      'The audio appears to be silent. Please check your microphone or upload a clearer recording.',
    );
  }

  return { samples: mono, duration };
}

export function getSupportedRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export function formatTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}`;
}

export function formatDurationHuman(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  if (m > 0) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  return `${s}s`;
}

export async function fetchAmiSampleBlob(): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(AMI_SAMPLE_URL, { mode: 'cors' });
  } catch {
    throw new Error(
      'Unable to download the AMI sample audio. Check your internet connection and try again.',
    );
  }
  if (!response.ok) {
    throw new Error(`Sample download failed (HTTP ${response.status}).`);
  }
  const blob = await response.blob();
  if (!blob || blob.size === 0) {
    throw new Error('Downloaded sample audio was empty.');
  }
  return blob;
}

export function formatMeetingDateInput(isoOrDate?: string): string {
  const date = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(date.getTime())) return formatMeetingDateInput();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function formatMeetingDateDisplay(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr || 'Date not set';
  return date.toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMeetingDateShort(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr || '';
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
