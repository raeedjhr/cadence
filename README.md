# Cadence

Record a discussion, review searchable notes, or study with flashcards. This repository contains the static website build for GitHub Pages.

## Use the website

Choose Meeting or Lecture, then select **Start recording**, choose a file or try the public sample. Keep the tab open while Whisper transcribes the audio. The first run downloads the Whisper base model. If your device has limited memory, choose tiny in Settings. Accuracy may decrease with a smaller model.

Click a timestamp to listen, correct any transcription errors and run analysis again. Browser mode extracts highlights, suggests possible tasks and decisions using wording in the transcript, and makes fill-in-the-blank flashcards. Review the suggestions against the recording, especially names and numbers. Export a Markdown report, a JSON file or a CSV deck for Anki.

## Privacy and storage

The site processes your audio on your device. The library lives in IndexedDB in the current browser profile. Other devices and the desktop edition have separate libraries. Clearing site data or leaving a private browsing session can remove saved work. Export anything you need to keep. Ask permission before recording others.

The site loads static files from GitHub Pages and downloads public Whisper model files from Hugging Face. The optional sample also comes from Hugging Face. The desktop link in Settings opens a separate local Cadence installation on the same computer if one is running. The website works without that installation.

## Credits

The sample is a 23-second MP3 excerpt from ES2002a in the [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/), University of Edinburgh Centre for Speech Technology Research. [Superlinked](https://huggingface.co/datasets/superlinked/sie-task-evidence) extracted and converted the audio. The sample is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Browser transcription uses [Transformers.js](https://github.com/huggingface/transformers.js), ONNX Runtime Web, and the [Whisper base](https://huggingface.co/Xenova/whisper-base) or [Whisper tiny](https://huggingface.co/Xenova/whisper-tiny) models. See the included third-party notices for software and font licenses.
