import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDown,
  FileText,
} from 'lucide-react';
import type { Meeting } from '../types/meeting';
import {
  copyToClipboard,
  downloadTextFile,
  formatMarkdown,
  formatWhatsAppText,
  slugifyFilename,
} from '../lib/exporters';

interface ExportMenuProps {
  meeting: Meeting;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function ExportMenu({ meeting, onNotify }: ExportMenuProps) {
  const [includeTranscript, setIncludeTranscript] = useState(true);
  const [copied, setCopied] = useState(false);

  const handleFullPdf = async () => {
    try {
      onNotify('Preparing PDF…', 'info');
      const { exportFullMoMPdf } = await import('../lib/pdfExport');
      exportFullMoMPdf(meeting, { includeTranscript });
      onNotify(
        includeTranscript
          ? 'Downloaded Full MoM PDF with transcript appendix.'
          : 'Downloaded Full MoM PDF.',
        'success',
      );
    } catch (err) {
      onNotify(`PDF export failed: ${err instanceof Error ? err.message : String(err)}`, 'error');
    }
  };

  const handleOnePagePdf = async () => {
    try {
      onNotify('Preparing PDF…', 'info');
      const { exportOnePageBriefPdf } = await import('../lib/pdfExport');
      exportOnePageBriefPdf(meeting);
      onNotify('Downloaded 1-Page Key Points & Action Items PDF.', 'success');
    } catch (err) {
      onNotify(`1-Page PDF export failed: ${err instanceof Error ? err.message : String(err)}`, 'error');
    }
  };

  const handleCopyWhatsApp = async () => {
    try {
      await copyToClipboard(formatWhatsAppText(meeting));
      setCopied(true);
      onNotify('Copied WhatsApp-friendly meeting summary to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      onNotify(`Copy failed: ${err instanceof Error ? err.message : String(err)}`, 'error');
    }
  };

  const handleDownloadMarkdown = () => {
    const md = formatMarkdown(meeting);
    downloadTextFile(`${slugifyFilename(meeting.title)}.md`, md, 'text/markdown;charset=utf-8');
    onNotify('Downloaded Markdown (.md) minutes.', 'success');
  };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
      <button
        type="button"
        onClick={handleFullPdf}
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
      >
        <FileDown className="h-3.5 w-3.5" />
        Full MoM PDF
      </button>

      <label className="inline-flex cursor-pointer select-none items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100">
        <input
          type="checkbox"
          checked={includeTranscript}
          onChange={(e) => setIncludeTranscript(e.target.checked)}
          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        Include Transcript
      </label>

      <span className="hidden sm:block h-4 w-px bg-slate-200" />

      <button
        type="button"
        onClick={handleOnePagePdf}
        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
      >
        <FileText className="h-3.5 w-3.5" />
        1-Page Brief PDF
      </button>

      <button
        type="button"
        onClick={handleCopyWhatsApp}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-slate-500" />
        )}
        {copied ? 'Copied!' : 'Copy WhatsApp Text'}
      </button>

      <button
        type="button"
        onClick={handleDownloadMarkdown}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
      >
        <Download className="h-3.5 w-3.5 text-slate-500" />
        .md
      </button>
    </div>
  );
}

