# Cadence — Meeting Minutes & On-Device Transcription

Start recording or browse for audio on the first screen. Expand **Meeting details and language** to set the title, date, attendees or transcription language. The first transcription needs a network connection to fetch Whisper. Search filters the sidebar while leaving the current meeting open. PDF tools load at export time.

Cadence is a **meeting-only**, 100% client-side web app that records or uploads meeting audio, transcribes it directly inside your browser using Whisper, and automatically generates structured **Minutes of Meeting (MoM)** ready to export as printable PDFs, WhatsApp-ready text, or Markdown.

**Live App:** [https://raeedjhr.github.io/cadence/](https://raeedjhr.github.io/cadence/)

---

## Features

- **Meeting-Only Workspace:** Optional Meeting Title, Date & Time, Attendees, and Language selector (`Auto`, `English`, `Bahasa Melayu`).
- **Live Recording & Upload:**
  - Record from your microphone with pause/resume, live timer, and real-time audio meter.
  - Upload `.mp3`, `.wav`, `.m4a`, or `.webm` files.
  - Test instantly with the built-in 23-second **AMI Meeting Corpus** sample (`ES2002a`).
- **Automatic On-Device Transcription:**
  - Runs in a dedicated Web Worker using **Transformers.js + ONNX Runtime Web + Whisper** (`Xenova/whisper-base` default, `Xenova/whisper-tiny` selectable in Settings).
  - Supports **English** and **Bahasa Melayu** (auto-detect or manually selected).
- **Auto-Generated Minutes of Meeting (MoM):**
  - Inline-editable Meeting Info (Title, Date/Time, Duration, Attendees).
  - Executive Summary (3–5 sentences).
  - Key Discussion Points with clickable timestamps synced to the audio player.
  - Decisions Made.
  - Editable Action Items table/checklist (`Done`, `Task`, `Owner`, `Due Date`).
  - Open Questions / Follow-ups.
- **Editable & Searchable Transcript:**
  - Highlighted transcript search, clickable timestamp playback, inline editing, and a **Regenerate Minutes** button after manual edits.
- **One-Click Client-Side Exports:**
  - **Full MoM PDF** (toggle to include or exclude the full transcript appendix).
  - **1-Page Brief PDF** (compact Key Points & Action Items sheet guaranteed to fit on 1 page).
  - **Copy WhatsApp Text** (formatted summary ready to paste).
  - **Download Markdown (`.md`)**.
- **Privacy & Local Storage:**
  - All audio, transcripts, and meeting minutes stay in your browser's **IndexedDB** with a searchable meeting history sidebar.

---

## Local Development

```bash
npm install
npm run dev
```

### Scripts

```bash
npm run typecheck   # TypeScript strict type-checking
npm test            # Run Vitest unit tests (MoM generator, exporters, PDFs)
npm run build       # Type-check and build production bundle to dist/
npm run preview     # Preview built dist/ locally
```

---

## Deployment

Pushing to `main` triggers `.github/workflows/deploy.yml`, which runs typecheck + tests, builds `dist/` with `base: './'`, and deploys automatically to GitHub Pages.

---

## Credits

- Sample audio is a 23-second excerpt from `ES2002a` in the [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/), University of Edinburgh Centre for Speech Technology Research, extracted by [Superlinked](https://huggingface.co/datasets/superlinked/sie-task-evidence) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- On-device transcription powered by [Transformers.js](https://github.com/huggingface/transformers.js), ONNX Runtime Web, and [Xenova/whisper-base](https://huggingface.co/Xenova/whisper-base) / [Xenova/whisper-tiny](https://huggingface.co/Xenova/whisper-tiny).
