import { useEffect, useState } from 'react';
import { HardDrive, ShieldCheck, Trash2, X } from 'lucide-react';
import type {
  AppSettings,
  TranscriptionLanguage,
  WhisperModelSize,
} from '../types/meeting';
import { formatBytes, getStorageSummary, type StorageSummary } from '../lib/db';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSaveSettings: (next: AppSettings) => void;
  onClearAllMeetings: () => Promise<void>;
}

export function SettingsModal({
  open,
  settings,
  onClose,
  onSaveSettings,
  onClearAllMeetings,
}: SettingsModalProps) {
  const [storage, setStorage] = useState<StorageSummary | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    getStorageSummary()
      .then(setStorage)
      .catch(() => setStorage(null));
  }, [open]);

  if (!open) return null;

  const setModel = (whisperModel: WhisperModelSize) => {
    onSaveSettings({ ...settings, whisperModel });
  };

  const setLanguage = (defaultLanguage: TranscriptionLanguage) => {
    onSaveSettings({ ...settings, defaultLanguage });
  };

  const handleClear = async () => {
    await onClearAllMeetings();
    setConfirmClear(false);
    const updated = await getStorageSummary().catch(() => ({
      meetingCount: 0,
      audioBytes: 0,
    }));
    setStorage(updated);
  };

  return (
    <dialog ref={node=>{if(node && !node.open) node.showModal()}} onCancel={onClose} aria-labelledby="settings-title" className="m-auto max-h-[90dvh] w-[min(94vw,32rem)] rounded-xl backdrop:bg-slate-900/40">
      <div
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="text-lg font-bold text-slate-900">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Whisper Model */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            On-Device Whisper Model
          </h3>
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setModel('base')}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                settings.whisperModel === 'base'
                  ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">Whisper Base</span>
                <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                  Default
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                <code>Xenova/whisper-base</code> — better accuracy for English &amp; Bahasa Melayu.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setModel('tiny')}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                settings.whisperModel === 'tiny'
                  ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">Whisper Tiny</span>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  Fastest
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                <code>Xenova/whisper-tiny</code> — smaller download for low-memory devices.
              </p>
            </button>
          </div>
        </div>

        {/* Default Language */}
        <div className="mt-5">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Default Transcription Language
            </span>
            <select
              value={settings.defaultLanguage}
              onChange={(e) => setLanguage(e.target.value as TranscriptionLanguage)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="auto">Auto-detect (English / Bahasa Melayu)</option>
              <option value="english">English</option>
              <option value="malay">Bahasa Melayu</option>
            </select>
          </label>
        </div>

        {/* Local Storage */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <HardDrive className="h-4 w-4 text-slate-500" />
              Browser Storage (IndexedDB)
            </div>
            {storage && (
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {storage.meetingCount} meeting{storage.meetingCount === 1 ? '' : 's'} ·{' '}
                {formatBytes(storage.audioBytes)} audio
              </span>
            )}
          </div>

          {!confirmClear ? (
            <button
              type="button"
              disabled={!storage || storage.meetingCount === 0}
              onClick={() => setConfirmClear(true)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All Saved Meetings
            </button>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-rose-50 px-3 py-2 ring-1 ring-rose-200">
              <span className="text-xs font-medium text-rose-800">
                Permanently delete all saved meetings and audio?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Yes, Clear All
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Privacy & Credits */}
        <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-emerald-50/70 p-3.5 text-xs leading-relaxed text-emerald-900 ring-1 ring-emerald-100">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div>
            <strong>100% Client-Side Privacy:</strong> Your recordings never leave this browser.
            Transcription uses{' '}
            <span className="font-medium">Transformers.js</span>,{' '}
            <span className="font-medium">ONNX Runtime Web</span>, and{' '}
            <span className="font-medium">Whisper</span> (from Hugging Face). Sample audio from
            the AMI Meeting Corpus (ES2002a, CC BY 4.0) via Superlinked.
          </div>
        </div>
      </div>
    </dialog>
  );
}
