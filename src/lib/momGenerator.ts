import {
  createId,
  type ActionItem,
  type Decision,
  type KeyPoint,
  type MeetingMinutes,
  type OpenQuestion,
  type TranscriptSegment,
} from '../types/meeting';

interface CandidateSentence {
  text: string;
  timestamp: number;
  end: number;
  tokens: string[];
  score: number;
}

// Comprehensive English + Bahasa Melayu stopwords
const STOPWORDS = new Set([
  // English
  'about', 'above', 'after', 'again', 'against', 'also', 'always', 'another',
  'because', 'been', 'before', 'being', 'below', 'between', 'both', 'could',
  'doing', 'does', 'done', 'down', 'during', 'each', 'even', 'every', 'from',
  'getting', 'going', 'gonna', 'good', 'great', 'have', 'here', 'hers', 'herself',
  'himself', 'into', 'just', 'kind', 'know', 'like', 'look', 'lots', 'make',
  'many', 'maybe', 'might', 'more', 'most', 'much', 'need', 'next', 'nice',
  'okay', 'once', 'only', 'other', 'ours', 'over', 'people', 'probably', 'quite',
  'really', 'right', 'said', 'same', 'shall', 'should', 'some', 'something',
  'sort', 'still', 'such', 'sure', 'take', 'than', 'that', 'their', 'theirs',
  'them', 'then', 'there', 'these', 'they', 'thing', 'things', 'think', 'this',
  'those', 'though', 'through', 'time', 'today', 'very', 'want', 'well', 'were',
  'what', 'when', 'where', 'which', 'while', 'will', 'with', 'without', 'would',
  'yeah', 'your', 'yours', 'the', 'and', 'for', 'are', 'but', 'not', 'you',
  'all', 'can', 'had', 'her', 'was', 'one', 'our', 'out', 'day', 'get', 'has',
  'him', 'his', 'how', 'its', 'let', 'may', 'now', 'old', 'see', 'two', 'way',
  'who', 'did', 'got', 'mean', 'well', 'yes', 'nope', 'yep', 'actually', 'basically',
  'literally', 'already', 'always', 'actually', 'around', 'back', 'come', 'first',
  // Bahasa Melayu
  'yang', 'dan', 'atau', 'untuk', 'dengan', 'pada', 'dari', 'daripada', 'kepada',
  'dalam', 'akan', 'adalah', 'ialah', 'ini', 'itu', 'juga', 'lagi', 'sahaja',
  'saja', 'sudah', 'telah', 'belum', 'boleh', 'dapat', 'tidak', 'bukan', 'tiada',
  'kalau', 'jika', 'bila', 'masa', 'kerana', 'sebab', 'tetapi', 'tapi', 'namun',
  'oleh', 'seperti', 'bagi', 'agar', 'supaya', 'tentang', 'mengenai', 'lebih',
  'kurang', 'sangat', 'amat', 'semua', 'setiap', 'beberapa', 'banyak', 'sedikit',
  'kita', 'kami', 'saya', 'aku', 'awak', 'anda', 'kamu', 'mereka', 'dia', 'beliau',
  'sini', 'situ', 'sana', 'macam', 'sekarang', 'tadi', 'lepas', 'terus', 'pun',
  'lah', 'kah', 'tah', 'nah', 'okey', 'baik', 'betul', 'cuma', 'hanya', 'memang',
  'adalah', 'ada', 'jadi', 'buat', 'pergi', 'datang', 'kata', 'cakap', 'rasa',
]);

// Decision indicators (EN + BM)
const DECISION_REGEX =
  /\b(?:we(?:'ve| have)?\s+(?:agreed|decided|approved|settled|confirmed|finalized|finalised|chosen)|decision\s+is|decided\s+(?:to|that|on)|agreed\s+(?:to|that|on)|let'?s\s+go\s+with|was\s+approved|will\s+proceed\s+with|settled\s+on|set\s+at|finali[sz]ed\s+(?:the|as|at)|approved\s+(?:the|by)|budget\s+(?:is|will be)|selling\s+price\s+(?:is|will be)|production\s+cost\s+(?:is|should be)|target\s+(?:is|will be)|we(?:'re| are)\s+going\s+with|we\s+will\s+use|diputuskan|keputusan(?:nya)?\s+(?:adalah|ialah)|kita\s+(?:telah\s+)?(?:ber)?setuju|bersetuju\s+(?:untuk|bahawa|dengan)|setuju\s+(?:untuk|dengan)|diluluskan|muktamad|disahkan|tetapkan\s+(?:bahawa|untuk|pada)|kita\s+pilih)\b/i;

// Action item indicators (EN + BM)
const ACTION_REGEX =
  /\b(?:I'll|I\s+will|we\s+(?:need\s+to|will|have\s+to|must|should)|please\s+(?:send|prepare|check|share|review|update|finali[sz]e|draft|schedule|design|create|follow\s+up|confirm|submit|contact|email|call)|action\s+item|assigned\s+to|to-?do|follow\s+up\s+(?:with|on)|(?:will|should|must|needs?\s+to|has\s+to|have\s+to|going\s+to)\s+(?:send|prepare|check|share|review|update|finali[sz]e|draft|schedule|design|create|build|write|submit|contact|confirm|arrange|organize|organise|coordinate|research|analyze|analyse|test|fix|deploy|deliver|complete|finish|look\s+into|take\s+care\s+of|handle|work\s+on)|saya\s+akan|kita\s+(?:perlu|kena|akan|mesti|harus)|tolong\s+(?:hantar|sediakan|semak|kongsikan|kongsi|hubungi|kemaskini|kemas\s+kini|siapkan|buat|urus|atur|sahkan)|sila\s+(?:hantar|sediakan|semak|kongsikan|hubungi|kemaskini|siapkan|sahkan)|tindakan|tugasan|akan\s+(?:hantar|sediakan|semak|kongsikan|kongsi|hubungi|kemaskini|kemas\s+kini|siapkan|urus|atur|sahkan|buat)|perlu\s+(?:hantar|sediakan|semak|kongsikan|hubungi|kemaskini|siapkan|sahkan)|susulan)\b/i;

// Open question / follow-up indicators (EN + BM)
const QUESTION_REGEX =
  /(?:\?|\b(?:open\s+question|need\s+to\s+(?:check|clarify|confirm|find\s+out|verify)|not\s+(?:sure|certain|clear)|unclear|tbd|to\s+be\s+(?:determined|confirmed|decided)|pending|clarify|still\s+open|whether\s+(?:we|the|it)|how\s+much|how\s+many|when\s+(?:will|can|should|is)|what\s+(?:about|is\s+the|if)|belum\s+(?:pasti|jelas|muktamad|sahkan)|perlu\s+(?:semak|pastikan|sahkan|jelasan)|soalan|masih\s+tergantung|tunggu\s+pengesahan|adakah|berapa|bila|bagaimana|macam\s+mana)\b)/i;

// Salience booster (numbers, currency, percentages, deadlines, key terms)
const SALIENCE_REGEX =
  /(?:\b(?:RM|USD|EUR|GBP|\$|€|£)\s*\d|\d+\s*(?:%|euro|euros|dollar|dollars|ringgit|million|thousand|k\b|weeks?|days?|months?|hours?|minutes?)|target|deadline|budget|cost|price|profit|revenue|milestone|launch|release|project|finance|design|feature|requirement|strategy|risk|issue|blocker|bajet|kos|harga|keuntungan|sasaran|tarikh\s+akhir|pelancaran|projek|kewangan|masalah|risiko|isu)\b/i;

// Deadline extraction (EN + BM)
const DUE_DATE_REGEX =
  /\b(?:by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|tonight|eod|end\s+of\s+(?:the\s+)?(?:day|week|month|quarter|year)|next\s+(?:monday|tuesday|wednesday|thursday|friday|week|month)|this\s+(?:week|friday|afternoon|evening)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)|Q[1-4])|due\s+(?:on|by)?\s*(?:monday|tuesday|wednesday|thursday|friday|tomorrow|next\s+week|\d{1,2}[/-]\d{1,2})|sebelum\s+(?:isnin|selasa|rabu|khamis|jumaat|sabtu|ahad|esok|lusa|minggu\s+depan|hujung\s+bulan|hujung\s+minggu|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}\s+(?:jan|feb|mac|apr|mei|jun|jul|ogo|ogos|sep|okt|nov|dis)\w*)|tarikh\s+akhir\s+(?:isnin|selasa|rabu|khamis|jumaat|sabtu|ahad|esok|minggu\s+depan|\d{1,2}[/-]\d{1,2})|pada\s+(?:isnin|selasa|rabu|khamis|jumaat|sabtu|ahad|minggu\s+depan)|minggu\s+depan|hujung\s+bulan|esok|tomorrow|next\s+week|end\s+of\s+(?:the\s+)?(?:week|month|quarter))\b/i;

function cleanFiller(text: string): string {
  return text
    .replace(/\b(?:um+|uh+|er+|ah+|hmm+|eh+)\b,?\s*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/^[,\s.\-:;]+/, '')
    .trim();
}

function capitalizeSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function ensureTerminalPunctuation(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (/[.!?]$/.test(trimmed)) return trimmed;
  return `${trimmed}.`;
}

function tokenize(text: string): string[] {
  const matches = text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  return matches.filter((token) => !STOPWORDS.has(token));
}

function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function splitIntoSentences(segments: TranscriptSegment[]): CandidateSentence[] {
  const candidates: CandidateSentence[] = [];

  for (const seg of segments) {
    const cleanedSeg = cleanFiller(seg.text);
    if (!cleanedSeg) continue;

    // Split on sentence boundaries while keeping punctuation
    const rawParts = cleanedSeg
      .split(/(?<=[.!?])\s+/)
      .map((part) => cleanFiller(part))
      .filter((part) => part.length > 0);

    const parts = rawParts.length > 0 ? rawParts : [cleanedSeg];
    const totalChars = parts.reduce((sum, p) => sum + p.length, 0) || 1;
    const segDuration = Math.max(0, (seg.end || seg.start) - seg.start);

    let elapsedChars = 0;
    for (const part of parts) {
      const startRatio = elapsedChars / totalChars;
      const endRatio = (elapsedChars + part.length) / totalChars;
      elapsedChars += part.length;

      const text = ensureTerminalPunctuation(capitalizeSentence(part));
      const wordCount = text.split(/\s+/).length;
      // Skip tiny conversational noise unless it's a question
      if (wordCount < 3 && !text.includes('?')) continue;

      candidates.push({
        text,
        timestamp: seg.start + segDuration * startRatio,
        end: seg.start + segDuration * endRatio,
        tokens: tokenize(text),
        score: 0,
      });
    }
  }

  // Fallback if everything was filtered out
  if (candidates.length === 0 && segments.length > 0) {
    for (const seg of segments) {
      const text = ensureTerminalPunctuation(capitalizeSentence(cleanFiller(seg.text) || seg.text.trim()));
      if (!text) continue;
      candidates.push({
        text,
        timestamp: seg.start,
        end: seg.end || seg.start,
        tokens: tokenize(text),
        score: 1,
      });
    }
  }

  return candidates;
}

function isNonRedundant(candidate: CandidateSentence, selected: CandidateSentence[], maxSim = 0.55): boolean {
  const norm = candidate.text.toLowerCase();
  for (const existing of selected) {
    if (existing.text.toLowerCase() === norm) return false;
    if (jaccardSimilarity(candidate.tokens, existing.tokens) >= maxSim) return false;
  }
  return true;
}

function extractOwner(sentence: string, attendees: string[]): string {
  // 1. Check explicit attendees list (case-insensitive word match)
  for (const rawAttendee of attendees) {
    const attendee = rawAttendee.trim();
    if (!attendee) continue;
    const firstName = attendee.split(/\s+/)[0];
    const escapedFull = attendee.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedFirst = firstName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    if (new RegExp(`\\b${escapedFull}\\b`, 'i').test(sentence)) {
      return attendee;
    }
    if (firstName.length >= 3 && new RegExp(`\\b${escapedFirst}\\b`, 'i').test(sentence)) {
      return attendee;
    }
  }

  // 2. Check "<Name> will / should / needs to / akan / perlu ..." pattern
  const enOwner = sentence.match(
    /\b([A-Z][a-z]{2,18})\s+(?:will|should|must|needs?\s+to|has\s+to|is\s+going\s+to|akan|perlu|kena|mesti|to\s+handle)\b/,
  );
  if (enOwner) {
    const name = enOwner[1];
    const ignored = new Set([
      'We', 'They', 'This', 'That', 'There', 'Here', 'Please', 'Team', 'Everyone',
      'Somebody', 'Someone', 'Also', 'Then', 'Next', 'Today', 'Maybe', 'Kita',
      'Saya', 'Kami', 'Mereka', 'Sila', 'Tolong', 'Untuk', 'Semua', 'Harap',
    ]);
    if (!ignored.has(name)) return name;
  }

  // 3. Check "assigned to <Name>" pattern
  const assignedMatch = sentence.match(/\bassigned\s+to\s+([A-Z][a-z]{2,18}(?:\s+[A-Z][a-z]{2,18})?)\b/);
  if (assignedMatch) return assignedMatch[1];

  return '';
}

function extractDueDate(sentence: string): string {
  const match = sentence.match(DUE_DATE_REGEX);
  if (!match) return '';
  return match[0].trim().replace(/[.,;!?]+$/, '');
}

function normalizeActionTask(sentence: string): string {
  return ensureTerminalPunctuation(
    capitalizeSentence(
      sentence
        .replace(/^(?:action\s+item|to-?do|tindakan|tugasan)\s*[:\-]\s*/i, '')
        .replace(/^(?:please|sila|tolong)\s+/i, '')
        .trim(),
    ),
  );
}

export interface GenerateMinutesOptions {
  title?: string;
  attendees?: string[];
  duration?: number;
}

export function generateMeetingMinutes(
  segments: TranscriptSegment[],
  options: GenerateMinutesOptions = {},
): MeetingMinutes {
  const attendees = (options.attendees ?? []).map((a) => a.trim()).filter(Boolean);
  const candidates = splitIntoSentences(segments);

  if (candidates.length === 0) {
    return {
      summary: 'No transcript text available to summarize yet.',
      keyPoints: [],
      decisions: [],
      actionItems: [],
      openQuestions: [],
      generatedAt: new Date().toISOString(),
    };
  }

  // Compute corpus term frequencies
  const termFreq = new Map<string, number>();
  for (const c of candidates) {
    for (const token of c.tokens) {
      termFreq.set(token, (termFreq.get(token) ?? 0) + 1);
    }
  }

  const attendeeLower = attendees.map((a) => a.toLowerCase().split(/\s+/)[0]).filter((a) => a.length >= 3);

  // Score every sentence
  for (const c of candidates) {
    const uniqueTokens = [...new Set(c.tokens)];
    const tfidfScore =
      uniqueTokens.reduce((sum, token) => sum + Math.log(1 + (termFreq.get(token) ?? 0)), 0) /
      Math.max(1, Math.sqrt(c.text.length));

    let boost = 0;
    if (DECISION_REGEX.test(c.text)) boost += 3.5;
    if (ACTION_REGEX.test(c.text)) boost += 2.5;
    if (SALIENCE_REGEX.test(c.text)) boost += 2.0;
    if (c.text.includes('?')) boost += 0.8;
    const lower = c.text.toLowerCase();
    if (attendeeLower.some((a) => lower.includes(a))) boost += 1.0;

    c.score = tfidfScore + boost;
  }

  const ranked = [...candidates].sort((a, b) => b.score - a.score);

  // 1. Executive Summary (3–5 sentences, chronological, non-redundant)
  const targetSummaryCount = Math.min(5, Math.max(Math.min(3, candidates.length), Math.ceil(candidates.length * 0.35)));
  const summarySelected: CandidateSentence[] = [];
  for (const c of ranked) {
    if (summarySelected.length >= targetSummaryCount) break;
    if (c.text.split(/\s+/).length < 5 && candidates.length > targetSummaryCount) continue;
    if (isNonRedundant(c, summarySelected, 0.52)) {
      summarySelected.push(c);
    }
  }
  if (summarySelected.length === 0) {
    summarySelected.push(...candidates.slice(0, Math.min(3, candidates.length)));
  }
  summarySelected.sort((a, b) => a.timestamp - b.timestamp);
  const summary = summarySelected.map((c) => c.text).join(' ');

  // 2. Key Discussion Points (4–10 crisp bullets across meeting timeline)
  const duration =
    options.duration && options.duration > 0
      ? options.duration
      : Math.max(...candidates.map((c) => c.end || c.timestamp), 30);
  const maxKeyPoints = Math.min(10, Math.max(4, Math.ceil(candidates.length * 0.6)));
  const windowCount = Math.min(5, Math.max(1, Math.floor(duration / 60) + 1));
  const windowSize = duration / windowCount;

  const keyPointCandidates: CandidateSentence[] = [];
  for (let w = 0; w < windowCount; w++) {
    const start = w * windowSize;
    const end = w === windowCount - 1 ? duration + 1 : (w + 1) * windowSize;
    const inWindow = ranked.filter((c) => c.timestamp >= start && c.timestamp < end);
    for (const c of inWindow) {
      if (keyPointCandidates.length >= maxKeyPoints) break;
      if (isNonRedundant(c, keyPointCandidates, 0.55)) {
        keyPointCandidates.push(c);
        if (keyPointCandidates.filter((k) => k.timestamp >= start && k.timestamp < end).length >= 2) {
          break;
        }
      }
    }
  }
  // Top up if we have fewer than desired
  for (const c of ranked) {
    if (keyPointCandidates.length >= Math.min(maxKeyPoints, candidates.length)) break;
    if (isNonRedundant(c, keyPointCandidates, 0.55)) {
      keyPointCandidates.push(c);
    }
  }
  keyPointCandidates.sort((a, b) => a.timestamp - b.timestamp);
  const keyPoints: KeyPoint[] = keyPointCandidates.map((c) => ({
    id: createId('kp'),
    text: c.text,
    timestamp: Math.round(c.timestamp * 10) / 10,
  }));

  // 3. Decisions Made
  const decisionCandidates: CandidateSentence[] = [];
  for (const c of candidates) {
    if (DECISION_REGEX.test(c.text) && isNonRedundant(c, decisionCandidates, 0.6)) {
      decisionCandidates.push(c);
    }
  }
  const decisions: Decision[] = decisionCandidates.slice(0, 12).map((c) => ({
    id: createId('dec'),
    text: c.text,
    timestamp: Math.round(c.timestamp * 10) / 10,
  }));

  // 4. Action Items
  const actionCandidates: CandidateSentence[] = [];
  for (const c of candidates) {
    if (ACTION_REGEX.test(c.text) && !c.text.trim().endsWith('?') && isNonRedundant(c, actionCandidates, 0.6)) {
      actionCandidates.push(c);
    }
  }
  const actionItems: ActionItem[] = actionCandidates.slice(0, 15).map((c) => ({
    id: createId('act'),
    done: false,
    task: normalizeActionTask(c.text),
    owner: extractOwner(c.text, attendees),
    dueDate: extractDueDate(c.text),
    timestamp: Math.round(c.timestamp * 10) / 10,
  }));

  // 5. Open Questions / Follow-ups
  const questionCandidates: CandidateSentence[] = [];
  for (const c of candidates) {
    if (QUESTION_REGEX.test(c.text) && isNonRedundant(c, questionCandidates, 0.6)) {
      questionCandidates.push(c);
    }
  }
  const openQuestions: OpenQuestion[] = questionCandidates.slice(0, 10).map((c) => ({
    id: createId('q'),
    text: c.text,
    timestamp: Math.round(c.timestamp * 10) / 10,
  }));

  return {
    summary,
    keyPoints,
    decisions,
    actionItems,
    openQuestions,
    generatedAt: new Date().toISOString(),
  };
}
