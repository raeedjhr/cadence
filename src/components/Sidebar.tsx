import { useState } from 'react';
import {
  CheckSquare,
  Clock,
  Mic,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { Meeting } from '../types/meeting';
import { formatDurationHuman, formatMeetingDateShort } from '../lib/audio';

interface SidebarProps {
  meetings: Meeting[];
  selectedId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectMeeting: (id: string) => void;
  onNewMeeting: () => void;
  onDeleteMeeting: (id: string) => void;
  onOpenSettings: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  meetings,
  selectedId,
  searchQuery,
  onSearchChange,
  onSelectMeeting,
  onNewMeeting,
  onDeleteMeeting,
  onOpenSettings,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100">
        <button
          type="button"
          onClick={() => {
            onNewMeeting();
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left group"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200 group-hover:bg-indigo-700 transition-colors">
            <Mic className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900">Cadence</div>
            <div className="text-[11px] font-medium text-slate-500">Meeting Minutes</div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Action */}
      <div className="p-3">
        <button
          type="button"
          onClick={() => {
            onNewMeeting();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700 active:bg-indigo-800 transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Meeting
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search meetings..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-colors"
          />
        </div>
      </div>

      {/* Meeting History List */}
      <div className="flex-1 overflow-y-auto px-2 pb-3">
        <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          History ({meetings.length})
        </div>

        {meetings.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs font-medium text-slate-500">
              {searchQuery.trim() ? 'No matching meetings.' : 'No meetings saved yet.'}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {searchQuery.trim()
                ? 'Try a different keyword or clear search.'
                : 'Record or upload audio to generate minutes automatically.'}
            </p>
          </div>
        ) : (
          <ul className="space-y-1">
            {meetings.map((meeting) => {
              const isSelected = meeting.id === selectedId;
              const isConfirming = confirmDeleteId === meeting.id;
              const totalTasks = meeting.minutes?.actionItems.length ?? 0;
              const openTasks =
                meeting.minutes?.actionItems.filter((item) => !item.done).length ?? 0;

              return (
                <li key={meeting.id} className="group relative">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onSelectMeeting(meeting.id);
                      onCloseMobile();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectMeeting(meeting.id);
                        onCloseMobile();
                      }
                    }}
                    className={`rounded-xl px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-indigo-50 ring-1 ring-indigo-200'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`line-clamp-2 text-xs font-semibold leading-snug ${
                          isSelected ? 'text-indigo-900' : 'text-slate-800'
                        }`}
                      >
                        {meeting.title || 'Untitled Meeting'}
                      </p>

                      {!isConfirming && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(meeting.id);
                          }}
                          className="shrink-0 rounded-md p-1 text-slate-300 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-rose-50 hover:text-rose-600 transition-all"
                          aria-label={`Delete ${meeting.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                      <span>{formatMeetingDateShort(meeting.meetingDate)}</span>
                      {meeting.duration > 0 && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3 w-3 text-slate-400" />
                          {formatDurationHuman(meeting.duration)}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-center gap-2">
                      {meeting.status === 'completed' && totalTasks > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          <CheckSquare className="h-2.5 w-2.5 text-indigo-500" />
                          {openTasks > 0 ? `${openTasks} open` : 'All done'}
                        </span>
                      )}
                      {meeting.status !== 'completed' && meeting.status !== 'failed' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-600" />
                          Processing
                        </span>
                      )}
                      {meeting.status === 'failed' && (
                        <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                          Failed
                        </span>
                      )}
                      {meeting.transcriptDirty && (
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          Edited
                        </span>
                      )}
                    </div>

                    {isConfirming && (
                      <div
                        className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-rose-50 px-2.5 py-1.5 ring-1 ring-rose-200"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-[11px] font-medium text-rose-800">Delete?</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              onDeleteMeeting(meeting.id);
                            }}
                            className="rounded bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-rose-700"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-slate-100 p-3 space-y-2">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <Settings className="h-4 w-4 text-slate-400" />
          Settings &amp; Model
        </button>

        <div className="flex items-center gap-1.5 px-2.5 text-[10px] font-medium text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
          <span>Saved in this browser</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block lg:w-72 lg:shrink-0 lg:h-screen lg:sticky lg:top-0">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <dialog aria-label="Meetings" ref={node=>{if(node && !node.open) node.showModal()}} onCancel={onCloseMobile} className="fixed inset-0 z-50 h-dvh max-h-none w-full max-w-none bg-transparent lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </dialog>
      )}
    </>
  );
}
