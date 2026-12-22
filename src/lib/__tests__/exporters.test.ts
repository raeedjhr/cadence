import { describe, expect, it } from 'vitest';
import { formatMarkdown, formatWhatsAppText, slugifyFilename } from '../exporters';
import { buildFullMoMPdf, buildOnePageBriefPdf } from '../pdfExport';
import type { Meeting } from '../../types/meeting';

function makeMeeting(overrides: Partial<Meeting> = {}): Meeting {
  return {
    id: 'mtg_test',
    title: 'Weekly Product & Ops Sync',
    meetingDate: '2026-12-22T10:00',
    createdAt: '2026-12-22T10:00:00.000Z',
    updatedAt: '2026-12-22T10:30:00.000Z',
    duration: 125,
    attendees: ['Aina', 'Daniel', 'Farid'],
    language: 'auto',
    modelUsed: 'base',
    status: 'completed',
    segments: [
      { id: 's1', start: 0, end: 12, text: 'Welcome to the weekly product sync meeting.' },
      { id: 's2', start: 12, end: 28, text: 'We agreed to freeze scope for version 2.0 on Friday.' },
      { id: 's3', start: 28, end: 42, text: 'Daniel will finalize the QA checklist by Thursday.' },
      { id: 's4', start: 42, end: 56, text: 'Do we need a second load test before launch?' },
    ],
    minutes: {
      summary:
        'The team aligned on freezing version 2.0 scope on Friday. Daniel will finalize the QA checklist by Thursday and the team discussed running a second load test before launch.',
      keyPoints: [
        { id: 'kp1', timestamp: 0, text: 'Reviewed weekly product sync agenda and milestones.' },
        { id: 'kp2', timestamp: 12, text: 'Confirmed scope freeze for version 2.0 on Friday.' },
      ],
      decisions: [
        { id: 'd1', timestamp: 12, text: 'Freeze scope for version 2.0 on Friday.' },
      ],
      actionItems: [
        {
          id: 'a1',
          done: false,
          task: 'Finalize the QA checklist',
          owner: 'Daniel',
          dueDate: 'by Thursday',
          timestamp: 28,
        },
        {
          id: 'a2',
          done: true,
          task: 'Share release notes draft',
          owner: 'Aina',
          dueDate: 'Today',
          timestamp: 32,
        },
      ],
      openQuestions: [
        { id: 'q1', timestamp: 42, text: 'Do we need a second load test before launch?' },
      ],
      generatedAt: '2026-12-22T10:30:00.000Z',
    },
    ...overrides,
  };
}

describe('exporters & PDF generation', () => {
  it('formats WhatsApp-friendly text cleanly without study/lecture terms', () => {
    const text = formatWhatsAppText(makeMeeting());
    expect(text).toContain('*Weekly Product & Ops Sync*');
    expect(text).toContain('*Executive Summary*');
    expect(text).toContain('*Key Discussion Points*');
    expect(text).toContain('*Decisions Made*');
    expect(text).toContain('*Action Items*');
    expect(text).toContain('[ ] Finalize the QA checklist (Owner: Daniel | Due: by Thursday)');
    expect(text).toContain('[x] Share release notes draft');
    expect(text.toLowerCase()).not.toContain('flashcard');
    expect(text.toLowerCase()).not.toContain('anki');
    expect(text.toLowerCase()).not.toContain('lecture');
  });

  it('formats Markdown with action items table and transcript appendix', () => {
    const md = formatMarkdown(makeMeeting());
    expect(md).toContain('# Weekly Product & Ops Sync');
    expect(md).toContain('| Done | Action Item | Owner | Due Date |');
    expect(md).toContain('Finalize the QA checklist');
    expect(md).toContain('## Full Transcript');
    expect(md).toContain('[00:12]');
    expect(slugifyFilename('Q4 Review: Malaysia & SG!')).toBe('q4-review-malaysia-sg');
  });

  it('builds Full MoM PDF with optional transcript appendix page', () => {
    const meeting = makeMeeting();
    const withoutAppendix = buildFullMoMPdf(meeting, { includeTranscript: false });
    const withAppendix = buildFullMoMPdf(meeting, { includeTranscript: true });

    expect(withoutAppendix.getNumberOfPages()).toBe(1);
    expect(withAppendix.getNumberOfPages()).toBe(2);
  });

  it('strictly keeps the 1-Page Brief PDF to exactly 1 page even for long meetings', () => {
    const longMeeting = makeMeeting({
      minutes: {
        summary:
          'Long executive summary covering architecture, budget, timeline, hiring, procurement, security review, QA readiness, customer rollout, and executive sign-off. '.repeat(
            6,
          ),
        keyPoints: Array.from({ length: 20 }, (_, i) => ({
          id: `kp_${i}`,
          timestamp: i * 45,
          text: `Key discussion point #${i + 1}: Reviewed milestone deliverables, staffing risks, and vendor estimates in detail.`,
        })),
        decisions: Array.from({ length: 10 }, (_, i) => ({
          id: `d_${i}`,
          timestamp: i * 60,
          text: `Decision #${i + 1}: Approved rollout phase and corresponding resource allocation.`,
        })),
        actionItems: Array.from({ length: 15 }, (_, i) => ({
          id: `a_${i}`,
          done: i % 3 === 0,
          task: `Complete follow-up deliverable #${i + 1} with engineering and finance stakeholders.`,
          owner: `Owner ${i + 1}`,
          dueDate: `2026-12-${String((i % 20) + 10).padStart(2, '0')}`,
          timestamp: i * 35,
        })),
        openQuestions: Array.from({ length: 8 }, (_, i) => ({
          id: `q_${i}`,
          timestamp: i * 50,
          text: `Open question #${i + 1}: Are all regional compliance requirements confirmed?`,
        })),
        generatedAt: '2026-12-22T12:00:00.000Z',
      },
    });

    const doc = buildOnePageBriefPdf(longMeeting);
    expect(doc.getNumberOfPages()).toBe(1);
  });
});
