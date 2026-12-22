import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  Calendar,
  Globe,
  Mic,
  Pause,
  Play,
  Sparkles,
  Square,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { TranscriptionLanguage, WhisperModelSize } from '../types/meeting';
import {
  formatMeetingDateInput,
  formatTimestamp,
  getSupportedRecorderMimeType,
} from '../lib/audio';

export interface CaptureMetadata {
  title: string;
  meetingDate: string;
  attendees: string[];
  language: TranscriptionLanguage;
}

interface CaptureViewProps {
  defaultLanguage: TranscriptionLanguage;
  whisperModel: WhisperModelSize;
  onStartProcessing: (blob: Blob, metadata: CaptureMetadata) => void;
  onTryAmiSample: (metadata: CaptureMetadata) => void;
  isLoadingSample: boolean;
  onOpenSettings: () => void;
}

export function CaptureView({
  defaultLanguage,
  whisperModel,
  onStartProcessing,
  onTryAmiSample,
  isLoadingSample,
  onOpenSettings,
}: CaptureViewProps) {
  const [title, setTitle] = useState('');
  const [meetingDate, setMeetingDate] = useState(() => formatMeetingDateInput());
  const [attendeesInput, setAttendeesInput] = useState('');
  const [language, setLanguage] = useState<TranscriptionLanguage>(defaultLanguage);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micError, setMicError] = useState('');

  // Upload state
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const isPausedRef = useRef(false);
  const cancelRecordingRef = useRef(false);

  useEffect(() => {
    setLanguage(defaultLanguage);
  }, [defaultLanguage]);

  const parsedAttendees = attendeesInput
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const buildMetadata = (fallbackTitle: string): CaptureMetadata => ({
    title: title.trim() || fallbackTitle,
    meetingDate: meetingDate || formatMeetingDateInput(),
    attendees: parsedAttendees,
    language,
  });

  const stopMeter = () => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
  };

  const stopTracks = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cancelRecordingRef.current = true;
      stopTimer();
      stopMeter();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      stopTracks();
    };
  }, []);

  const drawMeter = () => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    const render = () => {
      animFrameRef.current = requestAnimationFrame(render);
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      if (isPausedRef.current) {
        const barCount = 36;
        const gap = width / barCount;
        ctx.fillStyle = '#cbd5e1';
        for (let i = 0; i < barCount; i++) {
          ctx.fillRect(i * gap + 2, height / 2 - 2, Math.max(2, gap - 4), 4);
        }
        return;
      }

      analyser.getByteFrequencyData(dataArray);
      const barCount = 36;
      const gap = width / barCount;
      const step = Math.max(1, Math.floor(dataArray.length / barCount));

      for (let i = 0; i < barCount; i++) {
        let sum = 0;
        for (let j = 0; j < step; j++) {
          sum += dataArray[i * step + j] ?? 0;
        }
        const avg = sum / step;
        const normalized = Math.max(0.08, avg / 255);
        const barH = Math.max(4, normalized * (height - 8));
        const x = i * gap + 2;
        const y = (height - barH) / 2;

        ctx.fillStyle = normalized > 0.55 ? '#4f46e5' : '#818cf8';
        ctx.beginPath();
        ctx.roundRect(x, y, Math.max(3, gap - 4), barH, 3);
        ctx.fill();
      }
    };

    render();
  };

  const handleStartRecording = async () => {
    setMicError('');
    setUploadError('');

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError('Live microphone recording is not supported in this browser. Try uploading an audio file.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Setup live audio meter
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.78;
        source.connect(analyser);
        audioCtxRef.current = audioCtx;
        analyserRef.current = analyser;
      }

      const mimeType = getSupportedRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      cancelRecordingRef.current = false;
      isPausedRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopTimer();
        stopMeter();
        stopTracks();
        const wasCancelled = cancelRecordingRef.current;
        const finalChunks = chunksRef.current;
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        setIsRecording(false);
        setIsPaused(false);
        setElapsedSeconds(0);
        mediaRecorderRef.current = null;

        if (!wasCancelled && finalChunks.length > 0) {
          const blob = new Blob(finalChunks, { type: finalMime });
          const defaultLabel = `Meeting — ${new Date().toLocaleDateString(undefined, {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })}`;
          onStartProcessing(blob, buildMetadata(defaultLabel));
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setIsPaused(false);
      setElapsedSeconds(0);

      timerRef.current = window.setInterval(() => {
        if (!isPausedRef.current) {
          setElapsedSeconds((prev) => prev + 1);
        }
      }, 1000);

      requestAnimationFrame(() => drawMeter());
    } catch (err) {
      stopTracks();
      stopMeter();
      setMicError(
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Please allow microphone access in your browser settings.'
          : 'Could not start microphone recording. Check your input device and try again.',
      );
    }
  };

  const handlePauseResume = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    if (recorder.state === 'recording') {
      recorder.pause();
      isPausedRef.current = true;
      setIsPaused(true);
    } else if (recorder.state === 'paused') {
      recorder.resume();
      isPausedRef.current = false;
      setIsPaused(false);
    }
  };

  const handleStopAndGenerate = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    cancelRecordingRef.current = false;
    recorder.stop();
  };

  const handleCancelRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    cancelRecordingRef.current = true;
    recorder.stop();
  };

  const acceptedExtensions = ['.mp3', '.wav', '.m4a', '.webm'];

  const handleSelectedFile = (file: File | undefined) => {
    if (!file) return;
    setUploadError('');
    setMicError('');

    const lowerName = file.name.toLowerCase();
    const validExt = acceptedExtensions.some((ext) => lowerName.endsWith(ext));
    const validMime = file.type.startsWith('audio/') || file.type === 'video/webm';

    if (!validExt && !validMime) {
      setUploadError('Please upload an .mp3, .wav, .m4a, or .webm audio file.');
      return;
    }

    const fallbackTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Uploaded Meeting';
    onStartProcessing(file, buildMetadata(fallbackTitle));
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    handleSelectedFile(event.dataTransfer.files?.[0]);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Intro Header */}
      <div className="mb-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100">
          <Sparkles className="h-3.5 w-3.5" />
          On-Device Whisper · Automatic Minutes
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Record or upload a meeting
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          When recording stops, Cadence automatically transcribes audio in your browser (English &amp;
          Bahasa Melayu) and builds structured Minutes of Meeting ready to export as PDF or WhatsApp text.
        </p>
      </div>

      {/* Optional Meeting Details Card */}
      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Meeting Details <span className="font-normal normal-case text-slate-400">(optional — editable anytime)</span>
          </h2>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
          >
            Model: whisper-{whisperModel}
          </button>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-slate-700">Meeting Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Weekly Product Sync / Mesyuarat Projek Q4"
              disabled={isRecording}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
            />
          </label>

          <label className="block">
            <span className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Date &amp; Time
            </span>
            <input
              type="datetime-local"
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value)}
              disabled={isRecording}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
            />
          </label>

          <label className="block">
            <span className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Globe className="h-3.5 w-3.5 text-slate-400" />
              Language
            </span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as TranscriptionLanguage)}
              disabled={isRecording}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
            >
              <option value="auto">Auto-detect (English / Bahasa Melayu)</option>
              <option value="english">English</option>
              <option value="malay">Bahasa Melayu</option>
            </select>
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              Attendees <span className="font-normal text-slate-400">(comma-separated)</span>
            </span>
            <input
              type="text"
              value={attendeesInput}
              onChange={(e) => setAttendeesInput(e.target.value)}
              placeholder="e.g. Aina, Daniel, Farid, Sarah"
              disabled={isRecording}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
            />
            {parsedAttendees.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {parsedAttendees.map((name, idx) => (
                  <span
                    key={`${name}-${idx}`}
                    className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700"
                  >
                    {name}
                  </span>
                ))}
              </div>
            )}
          </label>
        </div>
      </section>

      {/* Live Microphone Recording Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
        {!isRecording ? (
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={handleStartRecording}
              disabled={isLoadingSample}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all disabled:opacity-50"
              aria-label="Start live microphone recording"
            >
              <Mic className="h-7 w-7" />
            </button>
            <h3 className="mt-4 text-base font-semibold text-slate-900">
              Start live recording
            </h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Pause or resume anytime. Clicking <strong>Stop &amp; Generate Minutes</strong> automatically
              starts transcription and builds your Minutes of Meeting.
            </p>
            <button
              type="button"
              onClick={handleStartRecording}
              disabled={isLoadingSample}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors disabled:opacity-50"
            >
              <Mic className="h-4 w-4" />
              Start Recording
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-100">
              <span
                className={`h-2 w-2 rounded-full ${
                  isPaused ? 'bg-amber-500' : 'bg-rose-600 animate-pulse'
                }`}
              />
              {isPaused ? 'Recording Paused' : 'Recording Live'}
            </div>

            <div className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatTimestamp(elapsedSeconds)}
            </div>

            <canvas
              ref={canvasRef}
              width={420}
              height={64}
              className="mt-4 h-16 w-full max-w-md rounded-xl bg-slate-50 px-2"
            />

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handlePauseResume}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                {isPaused ? 'Resume' : 'Pause'}
              </button>

              <button
                type="button"
                onClick={handleStopAndGenerate}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700 transition-colors"
              >
                <Square className="h-4 w-4 fill-current" />
                Stop &amp; Generate Minutes
              </button>

              <button
                type="button"
                onClick={handleCancelRecording}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              >
                <X className="h-4 w-4" />
                Cancel
              </button>
            </div>
          </div>
        )}

        {micError && (
          <div className="mt-4 rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 ring-1 ring-rose-100">
            {micError}
          </div>
        )}
      </section>

      {/* Divider */}
      <div className="my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        <span>or upload an existing recording</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      {/* Upload Dropzone + AMI Sample */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`sm:col-span-2 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50'
              : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50/70'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,.m4a,.webm,audio/*"
            className="hidden"
            onChange={(e) => {
              handleSelectedFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <Upload className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-800">
            Drop an audio file here
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Supports <strong>.mp3</strong>, <strong>.wav</strong>, <strong>.m4a</strong>, <strong>.webm</strong>
          </p>
          <button
            type="button"
            disabled={isRecording || isLoadingSample}
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            Browse Audio File
          </button>
          {uploadError && (
            <p className="mt-2.5 text-xs font-medium text-rose-600">{uploadError}</p>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5">
          <div>
            <span className="inline-flex items-center rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
              Quick Test
            </span>
            <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
              Try AMI Meeting Sample
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              23-second excerpt from ES2002a (AMI Meeting Corpus, CC BY 4.0) to test instant
              transcription, minutes &amp; PDF export.
            </p>
          </div>

          <button
            type="button"
            disabled={isRecording || isLoadingSample}
            onClick={() =>
              onTryAmiSample(buildMetadata('AMI Project Finance Sample (ES2002a)'))
            }
            className="mt-4 w-full rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-600 hover:text-white transition-colors disabled:opacity-60"
          >
            {isLoadingSample ? 'Downloading sample...' : 'Run 23s Sample'}
          </button>
        </div>
      </div>

      <p className="mt-5 text-center text-[11px] text-slate-400">
        Audio stays private on your device. First run downloads the Whisper model from Hugging Face
        and caches it in your browser. Please obtain consent before recording others.
      </p>
    </div>
  );
}
