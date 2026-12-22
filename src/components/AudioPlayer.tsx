import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Pause, Play, RotateCcw, RotateCw, Volume2 } from 'lucide-react';
import { formatTimestamp } from '../lib/audio';

export interface AudioPlayerHandle {
  seekAndPlay: (seconds: number) => void;
}

interface AudioPlayerProps {
  audioUrl: string | null;
  durationHint: number;
  onTimeUpdate?: (seconds: number) => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export const AudioPlayer = forwardRef<AudioPlayerHandle, AudioPlayerProps>(
  function AudioPlayer({ audioUrl, durationHint, onTimeUpdate }, ref) {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(durationHint);
    const [speed, setSpeed] = useState(1);

    useEffect(() => {
      setDuration(durationHint);
      setCurrentTime(0);
      setPlaying(false);
    }, [audioUrl, durationHint]);

    useImperativeHandle(ref, () => ({
      seekAndPlay(seconds: number) {
        const el = audioRef.current;
        if (!el) return;
        const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
        el.currentTime = clamped;
        setCurrentTime(clamped);
        onTimeUpdate?.(clamped);
        el.play().catch(() => {});
      },
    }));

    if (!audioUrl) {
      return null;
    }

    const total = duration > 0 ? duration : durationHint;

    const togglePlay = () => {
      const el = audioRef.current;
      if (!el) return;
      if (el.paused) {
        el.play().catch(() => {});
      } else {
        el.pause();
      }
    };

    const skip = (delta: number) => {
      const el = audioRef.current;
      if (!el) return;
      const next = Math.max(0, Math.min(total || el.duration || 0, el.currentTime + delta));
      el.currentTime = next;
      setCurrentTime(next);
      onTimeUpdate?.(next);
    };

    const handleScrub = (value: number) => {
      const el = audioRef.current;
      if (!el) return;
      el.currentTime = value;
      setCurrentTime(value);
      onTimeUpdate?.(value);
    };

    const handleSpeedChange = (nextSpeed: number) => {
      setSpeed(nextSpeed);
      if (audioRef.current) {
        audioRef.current.playbackRate = nextSpeed;
      }
    };

    return (
      <div className="sticky top-0 z-20 rounded-xl border border-slate-200 bg-white/95 px-3 py-2.5 shadow-sm backdrop-blur">
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
            e.currentTarget.playbackRate = speed;
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            setCurrentTime(t);
            onTimeUpdate?.(t);
          }}
        />

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={togglePlay}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
            aria-label={playing ? 'Pause recording' : 'Play recording'}
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => skip(-5)}
            className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            title="Back 5 seconds"
            aria-label="Back 5 seconds"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <span className="shrink-0 text-[11px] font-medium text-slate-600 tabular-nums">
            {formatTimestamp(currentTime)}
          </span>

          <input
            type="range"
            min={0}
            max={Math.max(0.1, total)}
            step={0.1}
            value={Math.min(currentTime, Math.max(0.1, total))}
            onChange={(e) => handleScrub(Number(e.target.value))}
            aria-label="Audio timeline"
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-200 accent-indigo-600"
          />

          <span className="shrink-0 text-[11px] font-medium text-slate-400 tabular-nums">
            {formatTimestamp(total)}
          </span>

          <button
            type="button"
            onClick={() => skip(5)}
            className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            title="Forward 5 seconds"
            aria-label="Forward 5 seconds"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-1 pl-1 border-l border-slate-200">
            <Volume2 className="hidden md:block h-3.5 w-3.5 text-slate-400" />
            <select
              value={speed}
              onChange={(e) => handleSpeedChange(Number(e.target.value))}
              aria-label="Playback speed"
              className="rounded-md bg-slate-50 px-1.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    );
  },
);
