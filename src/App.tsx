import { useMemo, useCallback, useEffect, useRef, useState } from 'react';
import {
  FileText,
  Menu,
  Mic,
  ScrollText,
  Settings,
  X,
} from 'lucide-react';
import {
  createId,
  type AppSettings,
  type Meeting,
  type MeetingMinutes,
  type WhisperModelSize,
  type WorkerProgressEvent,
} from './types/meeting';
import {
  buildSearchText,
  clearAllMeetings,
  deleteMeeting,
  getMeetingAudio,
  getSettings,
  listMeetings,
  saveMeeting,
  saveMeetingAudio,
  saveSettings,
} from './lib/db';
import {
  decodeAudioToMono16k,
  fetchAmiSampleBlob,
  formatMeetingDateInput,
} from './lib/audio';
import { transcribeWithWhisper } from './lib/whisperClient';
import { generateMeetingMinutes } from './lib/momGenerator';
import { Sidebar } from './components/Sidebar';
import { CaptureView, type CaptureMetadata } from './components/CaptureView';
import { ProcessingView } from './components/ProcessingView';
import { AudioPlayer, type AudioPlayerHandle } from './components/AudioPlayer';
import { ExportMenu } from './components/ExportMenu';
import { MinutesView } from './components/MinutesView';
import { TranscriptView } from './components/TranscriptView';
import { SettingsModal } from './components/SettingsModal';

type WorkspaceTab = 'minutes' | 'transcript';

interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => getSettings());
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('minutes');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);
  const [progressByMeeting, setProgressByMeeting] = useState<
    Record<string, WorkerProgressEvent>
  >({});
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playbackTime, setPlaybackTime] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const playerRef = useRef<AudioPlayerHandle | null>(null);
  const activeJobsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback(
    (message: string, tone: ToastMessage['tone'] = 'info') => {
      setToast({ id: Date.now(), message, tone });
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
    },
    [],
  );

  // Initial load & recover any meetings interrupted by tab reload
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const all = await listMeetings();
      const recovered: Meeting[] = [];
      for (const m of all) {
        if (
          m.status !== 'completed' &&
          m.status !== 'failed' &&
          !activeJobsRef.current.has(m.id)
        ) {
          const updated: Meeting = {
            ...m,
            status: 'failed',
            error: 'Processing was interrupted when the page closed. Click Retry to resume.',
          };
          await saveMeeting(updated);
          recovered.push(updated);
        } else {
          recovered.push(m);
        }
      }
      if (!cancelled) {
        setMeetings(recovered);
      }
    })().catch(() => notify('Meeting history is unavailable. Check your browser storage permissions.', 'error'));
    return () => {
      cancelled = true;
    };
  }, []);

  const index = useMemo(() => meetings.map(buildSearchText), [meetings]);
  const tokens = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = tokens.length ? meetings.filter((_, i) => tokens.every(t => index[i].includes(t))) : meetings;

  const selectedMeeting = meetings.find((m) => m.id === selectedId) ?? null;

  // Load audio Object URL for the selected meeting
  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;
    setPlaybackTime(0);

    if (!selectedId) {
      setAudioUrl(null);
      return;
    }

    getMeetingAudio(selectedId)
      .then((blob) => {
        if (cancelled || !blob) {
          if (!cancelled) setAudioUrl(null);
          return;
        }
        createdUrl = URL.createObjectURL(blob);
        setAudioUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) setAudioUrl(null);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [selectedId]);

  const upsertMeetingInState = useCallback((updated: Meeting) => {
    setMeetings((prev) => {
      const idx = prev.findIndex((m) => m.id === updated.id);
      if (idx === -1) return [updated, ...prev];
      const copy = [...prev];
      copy[idx] = updated;
      return copy;
    });
  }, []);

  const runPipeline = useCallback(
    async (meetingInput: Meeting, audioBlob?: Blob, overrideModel?: WhisperModelSize) => {
      if (activeJobsRef.current.has(meetingInput.id)) return;
      activeJobsRef.current.add(meetingInput.id);

      const modelUsed = overrideModel ?? meetingInput.modelUsed;
      let current: Meeting = {
        ...meetingInput,
        modelUsed,
        status: 'decoding',
        error: undefined,
      };

      const updateStatus = async (patch: Partial<Meeting>, message?: string) => {
        current = await saveMeeting({ ...current, ...patch });
        upsertMeetingInState(current);
        if (message) {
          setProgressByMeeting((prev) => ({
            ...prev,
            [current.id]: {
              stage:
                current.status === 'loading-model' ? 'loading-model' : 'transcribing',
              message,
            },
          }));
        }
      };

      try {
        await updateStatus({ status: 'decoding' }, 'Decoding audio to 16 kHz mono...');

        const blob = audioBlob ?? (await getMeetingAudio(current.id));
        if (!blob) {
          throw new Error('Stored audio file was not found in this browser.');
        }

        const { samples, duration } = await decodeAudioToMono16k(blob);
        await updateStatus(
          { duration, status: 'loading-model' },
          `Preparing Xenova/whisper-${modelUsed}...`,
        );

        const segments = await transcribeWithWhisper({
          samples,
          duration,
          modelSize: modelUsed,
          language: current.language,
          onProgress: (event) => {
            setProgressByMeeting((prev) => ({
              ...prev,
              [current.id]: event,
            }));
            if (event.stage === 'transcribing' && current.status !== 'transcribing') {
              current = { ...current, status: 'transcribing' };
              saveMeeting(current).then(upsertMeetingInState).catch(() => {});
            }
          },
        });

        if (segments.length === 0) {
          throw new Error(
            'No speech was detected in the recording. Please try a clearer audio clip.',
          );
        }

        await updateStatus(
          { segments, status: 'generating', transcriptDirty: false },
          'Generating structured Minutes of Meeting...',
        );

        const minutes = generateMeetingMinutes(segments, {
          title: current.title,
          attendees: current.attendees,
          duration,
        });

        await updateStatus({
          minutes,
          status: 'completed',
          transcriptDirty: false,
        });

        setActiveTab('minutes');
        notify('Transcription complete! Minutes of Meeting generated.', 'success');
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await updateStatus({ status: 'failed', error: message });
        notify(message, 'error');
      } finally {
        activeJobsRef.current.delete(current.id);
      }
    },
    [notify, upsertMeetingInState],
  );

  const handleStartProcessing = useCallback(
    async (blob: Blob, metadata: CaptureMetadata) => {
      const now = new Date().toISOString();
      const newMeeting: Meeting = {
        id: createId('mtg'),
        title: metadata.title || 'Untitled Meeting',
        meetingDate: metadata.meetingDate || formatMeetingDateInput(),
        createdAt: now,
        updatedAt: now,
        duration: 0,
        attendees: metadata.attendees,
        language: metadata.language,
        modelUsed: settings.whisperModel,
        status: 'queued',
        segments: [],
        minutes: null,
      };

      let saved: Meeting;
      try {
        await saveMeetingAudio(newMeeting.id, blob);
        saved = await saveMeeting(newMeeting);
      } catch {
        await deleteMeeting(newMeeting.id).catch(() => {});
        notify('Could not save audio. Check browser storage and try again.', 'error');
        return;
      }
      setSearchQuery('');
      upsertMeetingInState(saved);
      setSelectedId(saved.id);
      setActiveTab('minutes');

      void runPipeline(saved, blob);
    },
    [runPipeline, settings.whisperModel, upsertMeetingInState, notify],
  );

  const handleTryAmiSample = useCallback(
    async (metadata: CaptureMetadata) => {
      setIsLoadingSample(true);
      try {
        const blob = await fetchAmiSampleBlob();
        await handleStartProcessing(blob, metadata);
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err), 'error');
      } finally {
        setIsLoadingSample(false);
      }
    },
    [handleStartProcessing, notify],
  );

  const handleUpdateMeeting = useCallback(
    (patch: Partial<Meeting>) => {
      if (!selectedMeeting) return;
      const updated: Meeting = { ...selectedMeeting, ...patch };
      upsertMeetingInState(updated);
      void saveMeeting(updated);
    },
    [selectedMeeting, upsertMeetingInState],
  );

  const handleUpdateMinutes = useCallback(
    (minutes: MeetingMinutes) => {
      if (!selectedMeeting) return;
      const updated: Meeting = { ...selectedMeeting, minutes };
      upsertMeetingInState(updated);
      void saveMeeting(updated);
    },
    [selectedMeeting, upsertMeetingInState],
  );

  const handleUpdateSegment = useCallback(
    (segmentId: string, text: string) => {
      if (!selectedMeeting) return;
      const updated: Meeting = {
        ...selectedMeeting,
        transcriptDirty: true,
        segments: selectedMeeting.segments.map((seg) =>
          seg.id === segmentId ? { ...seg, text } : seg,
        ),
      };
      upsertMeetingInState(updated);
      void saveMeeting(updated);
    },
    [selectedMeeting, upsertMeetingInState],
  );

  const handleDeleteSegment = useCallback(
    (segmentId: string) => {
      if (!selectedMeeting) return;
      const updated: Meeting = {
        ...selectedMeeting,
        transcriptDirty: true,
        segments: selectedMeeting.segments.filter((seg) => seg.id !== segmentId),
      };
      upsertMeetingInState(updated);
      void saveMeeting(updated);
    },
    [selectedMeeting, upsertMeetingInState],
  );

  const handleRegenerateMinutes = useCallback(() => {
    if (!selectedMeeting) return;
    const regenerated = generateMeetingMinutes(selectedMeeting.segments, {
      title: selectedMeeting.title,
      attendees: selectedMeeting.attendees,
      duration: selectedMeeting.duration,
    });
    const updated: Meeting = {
      ...selectedMeeting,
      minutes: regenerated,
      transcriptDirty: false,
    };
    upsertMeetingInState(updated);
    void saveMeeting(updated);
    setActiveTab('minutes');
    notify('Minutes of Meeting regenerated from updated transcript.', 'success');
  }, [notify, selectedMeeting, upsertMeetingInState]);

  const handleDeleteMeeting = useCallback(
    async (id: string) => {
      await deleteMeeting(id);
      setMeetings((prev) => prev.filter((m) => m.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
      }
      notify('Meeting deleted.', 'info');
    },
    [notify, selectedId],
  );

  const handleSaveSettings = useCallback(
    (next: AppSettings) => {
      const saved = saveSettings(next);
      setSettings(saved);
      notify(`Saved settings (whisper-${saved.whisperModel}).`, 'success');
    },
    [notify],
  );

  const handleClearAllMeetings = useCallback(async () => {
    await clearAllMeetings();
    setMeetings([]);
    setSelectedId(null);
    notify('Cleared all saved meetings from IndexedDB.', 'info');
  }, [notify]);

  const handleSeekAudio = useCallback((seconds: number) => {
    playerRef.current?.seekAndPlay(seconds);
  }, []);

  const handleRetryWithTiny = useCallback(() => {
    if (!selectedMeeting) return;
    const updatedSettings = saveSettings({ ...settings, whisperModel: 'tiny' });
    setSettings(updatedSettings);
    void runPipeline(selectedMeeting, undefined, 'tiny');
  }, [runPipeline, selectedMeeting, settings]);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        meetings={matches}
        selectedId={selectedId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectMeeting={(id) => {
          setSelectedId(id);
          setActiveTab('minutes');
        }}
        onNewMeeting={() => {
          setSelectedId(null);
          setSearchQuery('');
        }}
        onDeleteMeeting={handleDeleteMeeting}
        onOpenSettings={() => setSettingsOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open meetings sidebar"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="flex items-center gap-2 font-bold text-slate-900"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Mic className="h-3.5 w-3.5" />
            </span>
            <span className="text-sm">Cadence</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <Settings className="h-5 w-5" />
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1">
          {!selectedMeeting ? (
            <CaptureView
              defaultLanguage={settings.defaultLanguage}
              whisperModel={settings.whisperModel}
              onStartProcessing={handleStartProcessing}
              onTryAmiSample={handleTryAmiSample}
              isLoadingSample={isLoadingSample}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          ) : selectedMeeting.status !== 'completed' ? (
            <ProcessingView
              meeting={selectedMeeting}
              progress={progressByMeeting[selectedMeeting.id] ?? null}
              onRetry={() => void runPipeline(selectedMeeting)}
              onRetryWithTiny={handleRetryWithTiny}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          ) : (
            <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 space-y-4">
              {/* Export Toolbar */}
              <ExportMenu meeting={selectedMeeting} onNotify={notify} />

              {/* Sticky Audio Player */}
              <AudioPlayer
                ref={playerRef}
                audioUrl={audioUrl}
                durationHint={selectedMeeting.duration}
                onTimeUpdate={setPlaybackTime}
              />

              {/* Tabs */}
              <div className="flex items-center gap-6 border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('minutes')}
                  className={`inline-flex items-center gap-2 border-b-2 px-1 py-3 text-sm font-semibold transition-colors ${
                    activeTab === 'minutes'
                      ? 'border-indigo-600 text-indigo-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  Minutes of Meeting
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('transcript')}
                  className={`inline-flex items-center gap-2 border-b-2 px-1 py-3 text-sm font-semibold transition-colors ${
                    activeTab === 'transcript'
                      ? 'border-indigo-600 text-indigo-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <ScrollText className="h-4 w-4" />
                  Transcript ({selectedMeeting.segments.length})
                  {selectedMeeting.transcriptDirty && (
                    <span className="h-2 w-2 rounded-full bg-amber-500" title="Edited" />
                  )}
                </button>
              </div>

              {activeTab === 'minutes' ? (
                <MinutesView
                  meeting={selectedMeeting}
                  onUpdateMeeting={handleUpdateMeeting}
                  onUpdateMinutes={handleUpdateMinutes}
                  onSeekAudio={handleSeekAudio}
                  onRegenerateMinutes={handleRegenerateMinutes}
                />
              ) : (
                <TranscriptView
                  segments={selectedMeeting.segments}
                  currentTime={playbackTime}
                  transcriptDirty={selectedMeeting.transcriptDirty}
                  onUpdateSegment={handleUpdateSegment}
                  onDeleteSegment={handleDeleteSegment}
                  onSeekAudio={handleSeekAudio}
                  onRegenerateMinutes={handleRegenerateMinutes}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onClearAllMeetings={handleClearAllMeetings}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-semibold shadow-lg ${
            toast.tone === 'success'
              ? 'bg-emerald-600 text-white'
              : toast.tone === 'error'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-900 text-white'
          }`}
        >
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="rounded p-0.5 opacity-80 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
