import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Settings,
} from 'lucide-react';
import type { Meeting, WorkerProgressEvent } from '../types/meeting';

interface ProcessingViewProps {
  meeting: Meeting;
  progress: WorkerProgressEvent | null;
  onRetry: () => void;
  onRetryWithTiny: () => void;
  onOpenSettings: () => void;
}

const STEPS: Array<{ key: Meeting['status']; label: string; detail: string }> = [
  { key: 'decoding', label: 'Preparing Audio', detail: 'Decoding and resampling to 16 kHz mono' },
  {
    key: 'loading-model',
    label: 'Loading Whisper Model',
    detail: 'Fetching quantized ONNX weights (cached after first run)',
  },
  {
    key: 'transcribing',
    label: 'Transcribing On-Device',
    detail: 'Running speech-to-text in a background Web Worker',
  },
  {
    key: 'generating',
    label: 'Generating Minutes of Meeting',
    detail: 'Extracting summary, key points, decisions, actions & questions',
  },
];

function getStepIndex(status: Meeting['status']): number {
  switch (status) {
    case 'queued':
    case 'decoding':
      return 0;
    case 'loading-model':
      return 1;
    case 'transcribing':
      return 2;
    case 'generating':
      return 3;
    case 'completed':
      return 4;
    case 'failed':
    default:
      return -1;
  }
}

export function ProcessingView({
  meeting,
  progress,
  onRetry,
  onRetryWithTiny,
  onOpenSettings,
}: ProcessingViewProps) {
  const currentIndex = getStepIndex(meeting.status);

  if (meeting.status === 'failed') {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-2xl border border-rose-200 bg-white p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-slate-900">
                Transcription could not complete
              </h2>
              <p className="mt-1 break-words text-xs leading-relaxed text-slate-600">
                {meeting.error || 'An unexpected error occurred while processing the recording.'}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Processing
            </button>

            {meeting.modelUsed !== 'tiny' && (
              <button
                type="button"
                onClick={onRetryWithTiny}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Switch to Whisper Tiny &amp; Retry
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900">
              {meeting.title || 'Processing Meeting'}
            </h2>
            <p className="text-xs text-slate-500">
              {progress?.message || 'Keep this tab open while Whisper runs on your device.'}
            </p>
          </div>
        </div>

        {/* Download / Progress bar when available */}
        {meeting.status === 'loading-model' &&
          typeof progress?.progress === 'number' &&
          progress.progress > 0 && (
            <div className="mt-5">
              <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-600">
                <span>Downloading Xenova/whisper-{meeting.modelUsed}</span>
                <span className="tabular-nums">{progress.progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(2, progress.progress))}%` }}
                />
              </div>
            </div>
          )}

        <ol className="mt-6 space-y-3">
          {STEPS.map((step, index) => {
            const isDone = index < currentIndex;
            const isActive = index === currentIndex;
            return (
              <li
                key={step.key}
                className={`flex items-start gap-3 rounded-xl px-3.5 py-2.5 transition-colors ${
                  isActive
                    ? 'bg-indigo-50 ring-1 ring-indigo-100'
                    : isDone
                      ? 'bg-emerald-50/50'
                      : 'bg-slate-50/60 opacity-65'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {isDone ? (
                    <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
                  ) : isActive ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin text-indigo-600" />
                  ) : (
                    <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full border border-slate-300 text-[10px] font-semibold text-slate-400">
                      {index + 1}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold ${
                      isActive
                        ? 'text-indigo-900'
                        : isDone
                          ? 'text-emerald-900'
                          : 'text-slate-600'
                    }`}
                  >
                    {step.label}
                  </div>
                  <div className="text-[11px] text-slate-500">{step.detail}</div>
                </div>
              </li>
            );
          })}
        </ol>

        <p className="mt-5 text-center text-[11px] text-slate-400">
          Minutes of Meeting will open automatically as soon as transcription completes.
        </p>
      </div>
    </div>
  );
}
