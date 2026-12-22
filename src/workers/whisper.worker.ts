import {
  env,
  pipeline,
  type AutomaticSpeechRecognitionPipeline,
} from '@huggingface/transformers';
import ortWasmUrl from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.wasm?url';
import {
  createId,
  type TranscriptSegment,
  type TranscriptionLanguage,
  type WhisperModelSize,
} from '../types/meeting';

// Configure ONNX Runtime Web for single-threaded WASM (required on GitHub Pages without COOP/COEP headers)
env.allowLocalModels = false;
if (env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.wasmPaths = {
    wasm: new URL(ortWasmUrl, self.location.href).href,
  };
}

interface TranscribeRequest {
  type: 'transcribe';
  id: string;
  samples: Float32Array;
  modelSize: WhisperModelSize;
  language: TranscriptionLanguage;
  duration: number;
}

interface ProgressPayload {
  type: 'progress';
  id: string;
  stage: 'loading-model' | 'transcribing';
  progress?: number;
  file?: string;
  message: string;
}

interface ResultPayload {
  type: 'result';
  id: string;
  segments: TranscriptSegment[];
}

interface ErrorPayload {
  type: 'error';
  id: string;
  error: string;
}

type OutgoingMessage = ProgressPayload | ResultPayload | ErrorPayload;

const pipelineCache = new Map<string, Promise<AutomaticSpeechRecognitionPipeline>>();

function post(msg: OutgoingMessage): void {
  self.postMessage(msg);
}

interface TransformersProgressInfo {
  status?: string;
  name?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
}

async function getTranscriber(
  requestId: string,
  modelSize: WhisperModelSize,
): Promise<AutomaticSpeechRecognitionPipeline> {
  const modelId = `Xenova/whisper-${modelSize}`;
  let cached = pipelineCache.get(modelId);
  if (!cached) {
    const fileProgress = new Map<string, { loaded: number; total: number }>();
    cached = pipeline('automatic-speech-recognition', modelId, {
      device: 'wasm',
      dtype: 'q8',
      progress_callback: (info: TransformersProgressInfo) => {
        if (info.status === 'progress' && info.file) {
          const loaded = info.loaded ?? 0;
          const total = info.total ?? 0;
          if (total > 0) {
            fileProgress.set(info.file, { loaded, total });
          }
          let sumLoaded = 0;
          let sumTotal = 0;
          for (const entry of fileProgress.values()) {
            sumLoaded += entry.loaded;
            sumTotal += entry.total;
          }
          const overall =
            sumTotal > 0
              ? Math.min(99, Math.round((sumLoaded / sumTotal) * 100))
              : Math.round(info.progress ?? 0);

          post({
            type: 'progress',
            id: requestId,
            stage: 'loading-model',
            progress: overall,
            file: info.file,
            message: `Downloading ${modelId} (${overall}%)`,
          });
        } else if (info.status === 'initiate') {
          post({
            type: 'progress',
            id: requestId,
            stage: 'loading-model',
            message: `Loading ${modelId}...`,
          });
        } else if (info.status === 'ready') {
          post({
            type: 'progress',
            id: requestId,
            stage: 'transcribing',
            progress: 100,
            message: 'Model ready. Transcribing audio on-device...',
          });
        }
      },
    }).catch((err: unknown) => {
      pipelineCache.delete(modelId);
      throw err;
    });
    pipelineCache.set(modelId, cached);
  }
  return cached;
}

interface WhisperChunk {
  timestamp: [number, number | null];
  text: string;
}

function normalizeChunks(
  chunks: WhisperChunk[] | undefined,
  fallbackText: string,
  duration: number,
): TranscriptSegment[] {
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;

  if (!chunks || chunks.length === 0) {
    const trimmed = fallbackText.trim();
    if (!trimmed) return [];
    return [
      {
        id: createId('seg'),
        start: 0,
        end: safeDuration,
        text: trimmed,
      },
    ];
  }

  const rawSegments: TranscriptSegment[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const text = (chunk.text ?? '').trim();
    if (!text) continue;
    const start = Number.isFinite(chunk.timestamp?.[0]) ? Math.max(0, chunk.timestamp[0]) : 0;
    const nextStart = chunks[i + 1]?.timestamp?.[0];
    const rawEnd = chunk.timestamp?.[1];
    const end =
      rawEnd !== null && rawEnd !== undefined && Number.isFinite(rawEnd)
        ? Math.max(start, rawEnd)
        : nextStart !== undefined && Number.isFinite(nextStart)
          ? Math.max(start, nextStart)
          : Math.max(start, safeDuration);

    // Split unusually long single chunks (> 2 sentences & > 180 chars) into readable segments
    if (text.length > 180 && /(?<=[.!?])\s+/.test(text)) {
      const parts = text
        .split(/(?<=[.!?])\s+/)
        .map((p) => p.trim())
        .filter(Boolean);
      const totalChars = parts.reduce((sum, p) => sum + p.length, 0) || 1;
      const span = Math.max(0, end - start);
      let cursor = start;
      for (const part of parts) {
        const partDur = span * (part.length / totalChars);
        rawSegments.push({
          id: createId('seg'),
          start: Math.round(cursor * 10) / 10,
          end: Math.round((cursor + partDur) * 10) / 10,
          text: part,
        });
        cursor += partDur;
      }
    } else {
      rawSegments.push({
        id: createId('seg'),
        start: Math.round(start * 10) / 10,
        end: Math.round(end * 10) / 10,
        text,
      });
    }
  }

  return rawSegments;
}

self.onmessage = async (event: MessageEvent<TranscribeRequest>) => {
  const data = event.data;
  if (!data || data.type !== 'transcribe') return;

  try {
    post({
      type: 'progress',
      id: data.id,
      stage: 'loading-model',
      message: `Preparing Xenova/whisper-${data.modelSize}...`,
    });

    const transcriber = await getTranscriber(data.id, data.modelSize);

    post({
      type: 'progress',
      id: data.id,
      stage: 'transcribing',
      message: 'Transcribing speech on-device...',
    });

    const options: Record<string, unknown> = {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: true,
      task: 'transcribe',
    };

    if (data.language === 'english' || data.language === 'malay') {
      options.language = data.language;
    }

    const rawOutput = await transcriber(data.samples, options);
    const result = Array.isArray(rawOutput) ? rawOutput[0] : rawOutput;

    const segments = normalizeChunks(
      (result as { chunks?: WhisperChunk[] }).chunks,
      (result as { text?: string }).text ?? '',
      data.duration,
    );

    post({
      type: 'result',
      id: data.id,
      segments,
    });
  } catch (err) {
    post({
      type: 'error',
      id: data.id,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
