import type { Meeting } from '../types/meeting';
import {
  formatDurationHuman,
  formatMeetingDateDisplay,
  formatTimestamp,
} from './audio';

export function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || 'meeting-minutes';
}

export function formatLanguageLabel(language: Meeting['language']): string {
  if (language === 'english') return 'English';
  if (language === 'malay') return 'Bahasa Melayu';
  return 'Auto (EN / BM)';
}

export function formatWhatsAppText(meeting: Meeting): string {
  const lines: string[] = [];
  const minutes = meeting.minutes;

  lines.push(`*${meeting.title || 'Meeting Minutes'}*`);
  lines.push(`Date: ${formatMeetingDateDisplay(meeting.meetingDate)}`);
  lines.push(`Duration: ${formatDurationHuman(meeting.duration)}`);
  if (meeting.attendees.length > 0) {
    lines.push(`Attendees: ${meeting.attendees.join(', ')}`);
  }

  if (minutes?.summary) {
    lines.push('');
    lines.push('*Executive Summary*');
    lines.push(minutes.summary);
  }

  if (minutes && minutes.keyPoints.length > 0) {
    lines.push('');
    lines.push('*Key Discussion Points*');
    for (const kp of minutes.keyPoints) {
      lines.push(`• [${formatTimestamp(kp.timestamp)}] ${kp.text}`);
    }
  }

  if (minutes && minutes.decisions.length > 0) {
    lines.push('');
    lines.push('*Decisions Made*');
    for (const d of minutes.decisions) {
      const ts = d.timestamp !== undefined ? `[${formatTimestamp(d.timestamp)}] ` : '';
      lines.push(`• ${ts}${d.text}`);
    }
  }

  if (minutes && minutes.actionItems.length > 0) {
    lines.push('');
    lines.push('*Action Items*');
    for (const item of minutes.actionItems) {
      const status = item.done ? '[x]' : '[ ]';
      const metaParts: string[] = [];
      if (item.owner.trim()) metaParts.push(`Owner: ${item.owner.trim()}`);
      if (item.dueDate.trim()) metaParts.push(`Due: ${item.dueDate.trim()}`);
      const meta = metaParts.length > 0 ? ` (${metaParts.join(' | ')})` : '';
      lines.push(`${status} ${item.task}${meta}`);
    }
  }

  if (minutes && minutes.openQuestions.length > 0) {
    lines.push('');
    lines.push('*Open Questions / Follow-ups*');
    for (const q of minutes.openQuestions) {
      const ts = q.timestamp !== undefined ? `[${formatTimestamp(q.timestamp)}] ` : '';
      lines.push(`• ${ts}${q.text}`);
    }
  }

  lines.push('');
  lines.push('_Generated with Cadence (on-device)_');

  return lines.join('\n');
}

function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function formatMarkdown(meeting: Meeting): string {
  const lines: string[] = [];
  const minutes = meeting.minutes;

  lines.push(`# ${meeting.title || 'Meeting Minutes'}`);
  lines.push('');
  lines.push(`- **Date:** ${formatMeetingDateDisplay(meeting.meetingDate)}`);
  lines.push(`- **Duration:** ${formatDurationHuman(meeting.duration)}`);
  lines.push(
    `- **Attendees:** ${meeting.attendees.length > 0 ? meeting.attendees.join(', ') : 'Not specified'}`,
  );
  lines.push(`- **Language:** ${formatLanguageLabel(meeting.language)}`);
  lines.push(`- **Model:** Xenova/whisper-${meeting.modelUsed}`);
  lines.push('');

  if (minutes?.summary) {
    lines.push('## Executive Summary');
    lines.push('');
    lines.push(minutes.summary);
    lines.push('');
  }

  lines.push('## Key Discussion Points');
  lines.push('');
  if (minutes && minutes.keyPoints.length > 0) {
    for (const kp of minutes.keyPoints) {
      lines.push(`- **[${formatTimestamp(kp.timestamp)}]** ${kp.text}`);
    }
  } else {
    lines.push('_No key discussion points recorded._');
  }
  lines.push('');

  lines.push('## Decisions Made');
  lines.push('');
  if (minutes && minutes.decisions.length > 0) {
    for (const d of minutes.decisions) {
      const ts = d.timestamp !== undefined ? `**[${formatTimestamp(d.timestamp)}]** ` : '';
      lines.push(`- ${ts}${d.text}`);
    }
  } else {
    lines.push('_No decisions recorded._');
  }
  lines.push('');

  lines.push('## Action Items');
  lines.push('');
  if (minutes && minutes.actionItems.length > 0) {
    lines.push('| Done | Action Item | Owner | Due Date |');
    lines.push('| :---: | :--- | :--- | :--- |');
    for (const item of minutes.actionItems) {
      const done = item.done ? '✓' : ' ';
      const owner = item.owner.trim() || 'Unassigned';
      const due = item.dueDate.trim() || 'TBD';
      lines.push(
        `| ${done} | ${escapeMarkdownCell(item.task)} | ${escapeMarkdownCell(owner)} | ${escapeMarkdownCell(due)} |`,
      );
    }
  } else {
    lines.push('_No action items recorded._');
  }
  lines.push('');

  lines.push('## Open Questions / Follow-ups');
  lines.push('');
  if (minutes && minutes.openQuestions.length > 0) {
    for (const q of minutes.openQuestions) {
      const ts = q.timestamp !== undefined ? `**[${formatTimestamp(q.timestamp)}]** ` : '';
      lines.push(`- ${ts}${q.text}`);
    }
  } else {
    lines.push('_No open questions recorded._');
  }
  lines.push('');

  lines.push('---');
  lines.push('');
  lines.push('## Full Transcript');
  lines.push('');
  if (meeting.segments.length > 0) {
    for (const seg of meeting.segments) {
      lines.push(`- **[${formatTimestamp(seg.start)}]** ${seg.text}`);
    }
  } else {
    lines.push('_Transcript is empty._');
  }
  lines.push('');

  return lines.join('\n');
}

export async function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!ok) {
    throw new Error('Could not copy text to clipboard.');
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
