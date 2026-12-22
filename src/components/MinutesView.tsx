import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  HelpCircle,
  ListChecks,
  Plus,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  createId,
  type ActionItem,
  type Decision,
  type KeyPoint,
  type Meeting,
  type MeetingMinutes,
  type OpenQuestion,
} from '../types/meeting';
import {
  formatDurationHuman,
  formatMeetingDateInput,
  formatTimestamp,
} from '../lib/audio';
import { formatLanguageLabel } from '../lib/exporters';

interface MinutesViewProps {
  meeting: Meeting;
  onUpdateMeeting: (patch: Partial<Meeting>) => void;
  onUpdateMinutes: (minutes: MeetingMinutes) => void;
  onSeekAudio: (seconds: number) => void;
  onRegenerateMinutes: () => void;
}

export function MinutesView({
  meeting,
  onUpdateMeeting,
  onUpdateMinutes,
  onSeekAudio,
  onRegenerateMinutes,
}: MinutesViewProps) {
  const [newAttendee, setNewAttendee] = useState('');

  const minutes: MeetingMinutes = meeting.minutes ?? {
    summary: '',
    keyPoints: [],
    decisions: [],
    actionItems: [],
    openQuestions: [],
    generatedAt: new Date().toISOString(),
  };

  const completedActions = minutes.actionItems.filter((a) => a.done).length;

  const handleAddAttendee = () => {
    const cleaned = newAttendee.trim();
    if (!cleaned) return;
    if (!meeting.attendees.some((a) => a.toLowerCase() === cleaned.toLowerCase())) {
      onUpdateMeeting({ attendees: [...meeting.attendees, cleaned] });
    }
    setNewAttendee('');
  };

  const handleRemoveAttendee = (index: number) => {
    onUpdateMeeting({
      attendees: meeting.attendees.filter((_, i) => i !== index),
    });
  };

  const updateKeyPoint = (id: string, patch: Partial<KeyPoint>) => {
    onUpdateMinutes({
      ...minutes,
      keyPoints: minutes.keyPoints.map((kp) => (kp.id === id ? { ...kp, ...patch } : kp)),
    });
  };

  const addKeyPoint = () => {
    onUpdateMinutes({
      ...minutes,
      keyPoints: [...minutes.keyPoints, { id: createId('kp'), text: '', timestamp: 0 }],
    });
  };

  const deleteKeyPoint = (id: string) => {
    onUpdateMinutes({
      ...minutes,
      keyPoints: minutes.keyPoints.filter((kp) => kp.id !== id),
    });
  };

  const updateDecision = (id: string, patch: Partial<Decision>) => {
    onUpdateMinutes({
      ...minutes,
      decisions: minutes.decisions.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    });
  };

  const addDecision = () => {
    onUpdateMinutes({
      ...minutes,
      decisions: [...minutes.decisions, { id: createId('dec'), text: '' }],
    });
  };

  const deleteDecision = (id: string) => {
    onUpdateMinutes({
      ...minutes,
      decisions: minutes.decisions.filter((d) => d.id !== id),
    });
  };

  const updateActionItem = (id: string, patch: Partial<ActionItem>) => {
    onUpdateMinutes({
      ...minutes,
      actionItems: minutes.actionItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    });
  };

  const addActionItem = () => {
    onUpdateMinutes({
      ...minutes,
      actionItems: [
        ...minutes.actionItems,
        { id: createId('act'), done: false, task: '', owner: '', dueDate: '' },
      ],
    });
  };

  const deleteActionItem = (id: string) => {
    onUpdateMinutes({
      ...minutes,
      actionItems: minutes.actionItems.filter((item) => item.id !== id),
    });
  };

  const updateQuestion = (id: string, patch: Partial<OpenQuestion>) => {
    onUpdateMinutes({
      ...minutes,
      openQuestions: minutes.openQuestions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
    });
  };

  const addQuestion = () => {
    onUpdateMinutes({
      ...minutes,
      openQuestions: [...minutes.openQuestions, { id: createId('q'), text: '' }],
    });
  };

  const deleteQuestion = (id: string) => {
    onUpdateMinutes({
      ...minutes,
      openQuestions: minutes.openQuestions.filter((q) => q.id !== id),
    });
  };

  return (
    <div className="space-y-5">
      {meeting.transcriptDirty && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-xs font-medium text-amber-900">
            You edited the transcript. Regenerate minutes to refresh the summary, key points, decisions, and action items.
          </p>
          <button
            type="button"
            onClick={onRegenerateMinutes}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Regenerate Minutes
          </button>
        </div>
      )}

      {/* 1. Meeting Info Card (inline editable) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Meeting Information
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5">
              <Clock className="h-3 w-3 text-slate-400" />
              {formatDurationHuman(meeting.duration)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5">
              <Globe className="h-3 w-3 text-slate-400" />
              {formatLanguageLabel(meeting.language)}
            </span>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-700">
              whisper-{meeting.modelUsed}
            </span>
          </div>
        </div>

        <input
          type="text"
          value={meeting.title}
          onChange={(e) => onUpdateMeeting({ title: e.target.value })}
          placeholder="Meeting Title"
          aria-label="Meeting Title"
          className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 -mx-2 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 hover:bg-slate-50 focus:border-indigo-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-colors"
        />

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="datetime-local"
              value={formatMeetingDateInput(meeting.meetingDate)}
              onChange={(e) => onUpdateMeeting({ meetingDate: e.target.value })}
              aria-label="Meeting Date and Time"
              className="w-full bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
            />
          </label>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={newAttendee}
              onChange={(e) => setNewAttendee(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  handleAddAttendee();
                }
              }}
              placeholder="Add attendee & press Enter..."
              className="w-full bg-transparent text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddAttendee}
              className="rounded px-2 py-0.5 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50"
            >
              Add
            </button>
          </div>
        </div>

        {meeting.attendees.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {meeting.attendees.map((name, idx) => (
              <span
                key={`${name}-${idx}`}
                className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700"
              >
                {name}
                <button
                  type="button"
                  onClick={() => handleRemoveAttendee(idx)}
                  aria-label={`Remove ${name}`}
                  className="rounded-full p-0.5 hover:bg-indigo-200/70"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 2. Executive Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-2.5 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">Executive Summary</h3>
        </div>
        <textarea
          value={minutes.summary}
          onChange={(e) => onUpdateMinutes({ ...minutes, summary: e.target.value })}
          rows={4}
          placeholder="Concise 3–5 sentence summary of the meeting..."
          className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-colors"
        />
      </section>

      {/* 3. Key Discussion Points */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            Key Discussion Points{' '}
            <span className="ml-1 text-xs font-normal text-slate-400">
              ({minutes.keyPoints.length})
            </span>
          </h3>
          <button
            type="button"
            onClick={addKeyPoint}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Point
          </button>
        </div>

        {minutes.keyPoints.length === 0 ? (
          <p className="text-xs italic text-slate-400">No key discussion points yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {minutes.keyPoints.map((kp) => (
              <li
                key={kp.id}
                className="group flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/50 p-2.5 focus-within:border-indigo-200 focus-within:bg-white"
              >
                <button
                  type="button"
                  onClick={() => onSeekAudio(kp.timestamp)}
                  title="Jump audio to this moment"
                  className="mt-0.5 shrink-0 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 tabular-nums hover:bg-indigo-600 hover:text-white transition-colors"
                >
                  {formatTimestamp(kp.timestamp)}
                </button>
                <textarea
                  value={kp.text}
                  onChange={(e) => updateKeyPoint(kp.id, { text: e.target.value })}
                  rows={Math.max(1, Math.ceil(kp.text.length / 76))}
                  placeholder="Enter discussion point..."
                  className="min-w-0 flex-1 resize-none bg-transparent text-sm leading-relaxed text-slate-800 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => deleteKeyPoint(kp.id)}
                  aria-label="Delete discussion point"
                  className="shrink-0 rounded-md p-1 text-slate-300 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-rose-50 hover:text-rose-600 transition-all"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 4. Decisions Made */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Decisions Made{' '}
              <span className="ml-1 text-xs font-normal text-slate-400">
                ({minutes.decisions.length})
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={addDecision}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Decision
          </button>
        </div>

        {minutes.decisions.length === 0 ? (
          <p className="text-xs italic text-slate-400">
            No formal decisions detected automatically. Click &ldquo;Add Decision&rdquo; to record one.
          </p>
        ) : (
          <ul className="space-y-2">
            {minutes.decisions.map((decision) => (
              <li
                key={decision.id}
                className="group flex items-start gap-2.5 rounded-xl bg-emerald-50/70 p-3 ring-1 ring-emerald-100"
              >
                {decision.timestamp !== undefined && (
                  <button
                    type="button"
                    onClick={() => onSeekAudio(decision.timestamp!)}
                    className="mt-0.5 shrink-0 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums ring-1 ring-emerald-200 hover:bg-emerald-600 hover:text-white transition-colors"
                  >
                    {formatTimestamp(decision.timestamp)}
                  </button>
                )}
                <textarea
                  value={decision.text}
                  onChange={(e) => updateDecision(decision.id, { text: e.target.value })}
                  rows={Math.max(1, Math.ceil(decision.text.length / 74))}
                  placeholder="Decision agreed..."
                  className="min-w-0 flex-1 resize-none bg-transparent text-sm leading-relaxed text-emerald-950 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => deleteDecision(decision.id)}
                  aria-label="Delete decision"
                  className="shrink-0 rounded-md p-1 text-emerald-400 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-rose-50 hover:text-rose-600 transition-all"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 5. Action Items Table / Checklist */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">Action Items</h3>
            {minutes.actionItems.length > 0 && (
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 tabular-nums">
                {completedActions}/{minutes.actionItems.length} completed
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={addActionItem}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Action Item
          </button>
        </div>

        {minutes.actionItems.length === 0 ? (
          <p className="text-xs italic text-slate-400">
            No action items detected automatically. Click &ldquo;Add Action Item&rdquo; to assign one.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[580px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="w-10 py-2 pr-2 text-center">Done</th>
                  <th className="py-2 pr-3">Task</th>
                  <th className="w-36 py-2 pr-3">Owner</th>
                  <th className="w-36 py-2 pr-2">Due Date</th>
                  <th className="w-10 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {minutes.actionItems.map((item) => (
                  <tr key={item.id} className="group align-top">
                    <td className="py-2.5 pr-2 text-center">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={(e) => updateActionItem(item.id, { done: e.target.checked })}
                        aria-label={`Mark "${item.task}" complete`}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <div className="flex items-start gap-2">
                        <input
                          type="text"
                          value={item.task}
                          onChange={(e) => updateActionItem(item.id, { task: e.target.value })}
                          placeholder="Describe action item..."
                          className={`w-full rounded-md px-2 py-1 text-sm focus:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-100 ${
                            item.done ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        />
                        {item.timestamp !== undefined && (
                          <button
                            type="button"
                            onClick={() => onSeekAudio(item.timestamp!)}
                            className="mt-1 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 tabular-nums hover:bg-indigo-600 hover:text-white transition-colors"
                          >
                            {formatTimestamp(item.timestamp)}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        value={item.owner}
                        onChange={(e) => updateActionItem(item.id, { owner: e.target.value })}
                        placeholder="Unassigned"
                        className="w-full rounded-md border border-transparent px-2 py-1 text-xs font-medium text-slate-700 placeholder:text-slate-400 hover:border-slate-200 focus:border-indigo-300 focus:bg-white focus:outline-none"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="text"
                        value={item.dueDate}
                        onChange={(e) => updateActionItem(item.id, { dueDate: e.target.value })}
                        placeholder="TBD"
                        className="w-full rounded-md border border-transparent px-2 py-1 text-xs font-medium text-slate-700 placeholder:text-slate-400 hover:border-slate-200 focus:border-indigo-300 focus:bg-white focus:outline-none"
                      />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteActionItem(item.id)}
                        aria-label="Delete action item"
                        className="rounded-md p-1 text-slate-300 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-rose-50 hover:text-rose-600 transition-all"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 6. Open Questions / Follow-ups */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Open Questions / Follow-ups{' '}
              <span className="ml-1 text-xs font-normal text-slate-400">
                ({minutes.openQuestions.length})
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={addQuestion}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Question
          </button>
        </div>

        {minutes.openQuestions.length === 0 ? (
          <p className="text-xs italic text-slate-400">No open questions or follow-ups recorded.</p>
        ) : (
          <ul className="space-y-2">
            {minutes.openQuestions.map((question) => (
              <li
                key={question.id}
                className="group flex items-start gap-2.5 rounded-xl bg-amber-50/70 p-3 ring-1 ring-amber-100"
              >
                {question.timestamp !== undefined && (
                  <button
                    type="button"
                    onClick={() => onSeekAudio(question.timestamp!)}
                    className="mt-0.5 shrink-0 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-700 tabular-nums ring-1 ring-amber-200 hover:bg-amber-600 hover:text-white transition-colors"
                  >
                    {formatTimestamp(question.timestamp)}
                  </button>
                )}
                <textarea
                  value={question.text}
                  onChange={(e) => updateQuestion(question.id, { text: e.target.value })}
                  rows={Math.max(1, Math.ceil(question.text.length / 74))}
                  placeholder="Open question or follow-up item..."
                  className="min-w-0 flex-1 resize-none bg-transparent text-sm leading-relaxed text-amber-950 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => deleteQuestion(question.id)}
                  aria-label="Delete open question"
                  className="shrink-0 rounded-md p-1 text-amber-400 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-rose-50 hover:text-rose-600 transition-all"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
