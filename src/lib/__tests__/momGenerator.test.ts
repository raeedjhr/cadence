import { describe, expect, it } from 'vitest';
import { generateMeetingMinutes } from '../momGenerator';
import type { TranscriptSegment } from '../../types/meeting';

describe('generateMeetingMinutes', () => {
  it('extracts structured English MoM with summary, key points, decisions, action items, and questions', () => {
    const segments: TranscriptSegment[] = [
      {
        id: '1',
        start: 0,
        end: 10,
        text: 'Um, welcome everyone to the Q4 remote control project finance review.',
      },
      {
        id: '2',
        start: 10,
        end: 22,
        text: 'We agreed to set the selling price at 25 euro and the production cost target is 12.50 euro.',
      },
      {
        id: '3',
        start: 22,
        end: 35,
        text: 'Sarah will prepare the updated profit forecast by Friday.',
      },
      {
        id: '4',
        start: 35,
        end: 46,
        text: 'Daniel will review the supplier contract next week to lower component costs.',
      },
      {
        id: '5',
        start: 46,
        end: 58,
        text: 'We also decided to launch the initial pilot in Europe before expanding globally.',
      },
      {
        id: '6',
        start: 58,
        end: 68,
        text: 'How much lead time do we need from the packaging vendor?',
      },
    ];

    const minutes = generateMeetingMinutes(segments, {
      title: 'Q4 Finance Review',
      attendees: ['Sarah Lim', 'Daniel Wong'],
      duration: 68,
    });

    expect(minutes.summary.length).toBeGreaterThan(40);
    expect(minutes.keyPoints.length).toBeGreaterThanOrEqual(3);
    expect(minutes.keyPoints[0].timestamp).toBeGreaterThanOrEqual(0);

    // Decisions
    expect(minutes.decisions.length).toBeGreaterThanOrEqual(2);
    expect(minutes.decisions.some((d) => /25 euro|selling price/i.test(d.text))).toBe(true);
    expect(minutes.decisions.some((d) => /pilot in Europe/i.test(d.text))).toBe(true);

    // Action Items with owner & due date
    expect(minutes.actionItems.length).toBeGreaterThanOrEqual(2);
    const sarahAction = minutes.actionItems.find((a) => /profit forecast/i.test(a.task));
    expect(sarahAction).toBeDefined();
    expect(sarahAction?.owner).toBe('Sarah Lim');
    expect(sarahAction?.dueDate.toLowerCase()).toContain('friday');

    const danielAction = minutes.actionItems.find((a) => /supplier contract/i.test(a.task));
    expect(danielAction).toBeDefined();
    expect(danielAction?.owner).toBe('Daniel Wong');
    expect(danielAction?.dueDate.toLowerCase()).toContain('next week');

    // Open Questions
    expect(minutes.openQuestions.length).toBeGreaterThanOrEqual(1);
    expect(minutes.openQuestions.some((q) => q.text.includes('?'))).toBe(true);
  });

  it('extracts Bahasa Melayu decisions, action items with owner/due date, and open questions', () => {
    const segments: TranscriptSegment[] = [
      {
        id: 'bm1',
        start: 0,
        end: 12,
        text: 'Kita bersetuju untuk meluluskan bajet RM15,000 bagi kempen pelancaran produk baharu.',
      },
      {
        id: 'bm2',
        start: 12,
        end: 24,
        text: 'Ahmad akan sediakan laporan kewangan sebelum Jumaat.',
      },
      {
        id: 'bm3',
        start: 24,
        end: 36,
        text: 'Adakah pembekal sudah sahkan jadual penghantaran untuk minggu depan?',
      },
    ];

    const minutes = generateMeetingMinutes(segments, {
      title: 'Mesyuarat Bajet Projek',
      attendees: ['Ahmad', 'Aina'],
      duration: 36,
    });

    expect(minutes.summary.length).toBeGreaterThan(20);
    expect(minutes.decisions.some((d) => /bersetuju|RM15,000/i.test(d.text))).toBe(true);

    const ahmadTask = minutes.actionItems.find((a) => /laporan kewangan/i.test(a.task));
    expect(ahmadTask).toBeDefined();
    expect(ahmadTask?.owner).toBe('Ahmad');
    expect(ahmadTask?.dueDate.toLowerCase()).toContain('jumaat');

    expect(minutes.openQuestions.some((q) => /pembekal/i.test(q.text))).toBe(true);
  });

  it('handles empty transcript gracefully', () => {
    const minutes = generateMeetingMinutes([]);
    expect(minutes.keyPoints).toHaveLength(0);
    expect(minutes.decisions).toHaveLength(0);
    expect(minutes.actionItems).toHaveLength(0);
    expect(minutes.openQuestions).toHaveLength(0);
    expect(minutes.summary.length).toBeGreaterThan(0);
  });
});
