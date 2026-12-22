import { useMemo, useState } from 'react';
import { Pencil, Search, Sparkles, Trash2 } from 'lucide-react';
import type { TranscriptSegment } from '../types/meeting';
import { formatTimestamp } from '../lib/audio';

interface TranscriptViewProps {
  segments: TranscriptSegment[];
  currentTime: number;
  transcriptDirty?: boolean;
  onUpdateSegment: (id: string, text: string) => void;
  onDeleteSegment: (id: string) => void;
  onSeekAudio: (seconds: number) => void;
  onRegenerateMinutes: () => void;
}

export function TranscriptView({
  segments,
  currentTime,
  transcriptDirty,
  onUpdateSegment,
  onDeleteSegment,
  onSeekAudio,
  onRegenerateMinutes,
}: TranscriptViewProps) {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredSegments = useMemo(() => {
    if (!normalizedQuery) return segments;
    return segments.filter((seg) => seg.text.toLowerCase().includes(normalizedQuery));
  }, [segments, normalizedQuery]);

  const highlightText = (text: string) => {
    if (!normalizedQuery) return text;
    const escaped = normalizedQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
    return parts.map((part, idx) =>
      part.toLowerCase() === normalizedQuery ? (
        <mark key={idx} className="rounded bg-amber-200 px-0.5 text-slate-900">
          {part}
        </mark>
      ) : (
        <span key={idx}>{part}</span>
      ),
    );
  };

  return (
    <div className="space-y-4">
      {/* Search + Regenerate Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search transcript..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="flex items-center gap-2.5">
          {normalizedQuery && (
            <span className="text-xs font-medium text-slate-500">
              {filteredSegments.length} match{filteredSegments.length === 1 ? '' : 'es'}
            </span>
          )}

          <button
            type="button"
            onClick={onRegenerateMinutes}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              transcriptDirty
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700'
                : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Regenerate Minutes
          </button>
        </div>
      </div>

      {transcriptDirty && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
          Transcript edited — click <strong>Regenerate Minutes</strong> above to update the executive summary, key points, decisions, and action items.
        </div>
      )}

      {/* Segments List */}
      <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-xs">
        {filteredSegments.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            {normalizedQuery
              ? `No transcript lines match "${query}".`
              : 'Transcript is empty.'}
          </div>
        ) : (
          filteredSegments.map((seg) => {
            const isPlaying =
              currentTime >= seg.start &&
              currentTime < (seg.end > seg.start ? seg.end : seg.start + 5);
            const isEditing = editingId === seg.id;

            return (
              <div
                key={seg.id}
                className={`group flex items-start gap-3 px-4 py-3.5 transition-colors ${
                  isPlaying ? 'bg-indigo-50/60' : 'hover:bg-slate-50/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSeekAudio(seg.start)}
                  title="Play from this timestamp"
                  className={`mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors ${
                    isPlaying
                      ? 'bg-indigo-600 text-white'
                      : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white'
                  }`}
                >
                  {formatTimestamp(seg.start)}
                </button>

                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <textarea
                      autoFocus
                      value={seg.text}
                      rows={Math.max(2, Math.ceil(seg.text.length / 80))}
                      onChange={(e) => onUpdateSegment(seg.id, e.target.value)}
                      onBlur={() => setEditingId(null)}
                      className="w-full rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-sm leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                  ) : (
                    <p
                      onClick={() => setEditingId(seg.id)}
                      title="Click to edit transcript text"
                      className="cursor-text text-sm leading-relaxed text-slate-800"
                    >
                      {highlightText(seg.text)}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => setEditingId(seg.id)}
                    aria-label="Edit segment"
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSegment(seg.id)}
                    aria-label="Delete segment"
                    className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <p className="text-center text-[11px] text-slate-400">
        Click any timestamp to play the audio, or click any line to fix names, numbers, or wording.
      </p>
    </div>
  );
}
