/**
 * @fileoverview Lazily loads and runs the Kokoro in-browser TTS model, preferring WebGPU over WASM.
 */
'use client';

// `kokoro-js` (transformers.js / onnxruntime-web) is a browser-only library
// that is large and only needed once the user actually invokes TTS. Import it
// lazily via a dynamic `import()` rather than a top-level static import so it:
//   * code-splits into its own chunk that downloads on demand, and
//   * is never evaluated at module load — in particular it stays out of the
//     server (rsc/ssr) render path, where onnxruntime has no place.
type DeviceMode = 'wasm' | 'webgpu';
type DType = 'fp32' | 'fp16' | 'q8' | 'q4' | 'q4f16';

interface Backend {
  device: DeviceMode;
  dtype: DType;
}

const WEBGPU_BACKEND: Backend = { device: 'webgpu', dtype: 'fp32' };
const WASM_BACKEND: Backend = { device: 'wasm', dtype: 'q8' };

const MODEL_ID = 'hexgrad/Kokoro-82M';

let ttsPromise: Promise<any> | null = null;
let chosenDevice: DeviceMode | null = null;

function supportsWebGPU() {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

async function hasWorkingWebGPU(): Promise<boolean> {
  if (!supportsWebGPU()) return false;
  try {
    const adapter = await (navigator as any).gpu.requestAdapter();
    return adapter != null;
  } catch {
    return false;
  }
}

export function getRecommendedBackend(): Backend {
  return supportsWebGPU() ? WEBGPU_BACKEND : WASM_BACKEND;
}

export type KokoroLoadProgress = {
  status: 'initiate' | 'download' | 'progress' | 'progress_total' | 'done' | 'ready';
  name?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
  files?: Record<string, { loaded: number; total: number }>;
};

async function loadModel(progressCallback?: (p: KokoroLoadProgress) => void): Promise<any> {
  const backends: Backend[] = [];
  if (await hasWorkingWebGPU()) backends.push(WEBGPU_BACKEND);
  backends.push(WASM_BACKEND);

  let KokoroTTS: any;
  try {
    ({ KokoroTTS } = await import('kokoro-js'));
  } catch (error) {
    throw new Error(
      'In-browser Kokoro TTS needs the optional `kokoro-js` package ' +
        '(pulls onnxruntime-web). Install it with `bun add kokoro-js`. ' +
        `(import failed: ${error instanceof Error ? error.message : String(error)})`,
    );
  }

  let lastErr: unknown;
  for (const backend of backends) {
    try {
      const tts = await KokoroTTS.from_pretrained(MODEL_ID, {
        device: backend.device,
        dtype: backend.dtype,
        progress_callback: progressCallback as any,
      });
      chosenDevice = backend.device;
      return tts;
    } catch (err) {
      lastErr = err;
      console.warn(
        `Kokoro model failed to load on "${backend.device}" backend:`,
        err,
      );
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error('Failed to load Kokoro model');
}

export async function preloadKokoro(progressCallback?: (p: KokoroLoadProgress) => void) {
  if (!ttsPromise) {
    ttsPromise = loadModel(progressCallback).catch((err) => {
      ttsPromise = null;
      throw err;
    });
  }

  return ttsPromise;
}

export async function getKokoro(progressCallback?: (p: KokoroLoadProgress) => void) {
  return preloadKokoro(progressCallback);
}

export async function getVoiceList(): Promise<string[]> {
  const tts = await getKokoro();
  return Object.keys(tts.voices);
}

export function getLoadedBackend() {
  return chosenDevice;
}
