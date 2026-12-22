import {
  createId,
  type TranscriptSegment,
  type TranscriptionLanguage,
  type WhisperModelSize,
  type WorkerProgressEvent,
} from '../types/meeting';

interface PendingJob {
  resolve: (segments: TranscriptSegment[]) => void;
  reject: (err: Error) => void;
  onProgress?: (event: WorkerProgressEvent) => void;
}

interface WorkerOutgoing {
  type: 'progress' | 'result' | 'error';
  id: string;
  stage?: 'loading-model' | 'transcribing';
  progress?: number;
  file?: string;
  message?: string;
  segments?: TranscriptSegment[];
  error?: string;
}

let workerInstance: Worker | null = null;
const pendingJobs = new Map<string, PendingJob>();

function resetWorker(reason?: Error): void {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
  if (reason) {
    for (const [, job] of pendingJobs) {
      job.reject(reason);
    }
    pendingJobs.clear();
  }
}

function getWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(
      new URL('../workers/whisper.worker.ts', import.meta.url),
      { type: 'module' },
    );

    workerInstance.onmessage = (event: MessageEvent<WorkerOutgoing>) => {
      const msg = event.data;
      const job = pendingJobs.get(msg.id);
      if (!job) return;

      if (msg.type === 'progress') {
        job.onProgress?.({
          stage: msg.stage ?? 'transcribing',
          progress: msg.progress,
          file: msg.file,
          message: msg.message ?? 'Working...',
        });
      } else if (msg.type === 'result') {
        pendingJobs.delete(msg.id);
        job.resolve(msg.segments ?? []);
      } else if (msg.type === 'error') {
        pendingJobs.delete(msg.id);
        job.reject(
          new Error(
            msg.error ||
              'Browser Whisper failed. Check your connection for model downloads or try Whisper Tiny in Settings.',
          ),
        );
      }
    };

    workerInstance.onerror = (event: ErrorEvent) => {
      resetWorker(
        new Error(
          `Cannot load Whisper worker in this browser. ${event.message || 'Unknown worker error.'}`,
        ),
      );
    };
  }
  return workerInstance;
}

export interface TranscribeOptions {
  samples: Float32Array;
  duration: number;
  modelSize: WhisperModelSize;
  language: TranscriptionLanguage;
  onProgress?: (event: WorkerProgressEvent) => void;
}

export function transcribeWithWhisper(options: TranscribeOptions): Promise<TranscriptSegment[]> {
  return new Promise((resolve, reject) => {
    const id = createId('job');
    const worker = getWorker();
    pendingJobs.set(id, {
      resolve,
      reject,
      onProgress: options.onProgress,
    });

    // Clone buffer before transfer so callers never lose ownership of their array
    const transferableSamples = new Float32Array(options.samples);
    worker.postMessage(
      {
        type: 'transcribe',
        id,
        samples: transferableSamples,
        modelSize: options.modelSize,
        language: options.language,
        duration: options.duration,
      },
      [transferableSamples.buffer],
    );
  });
}
