/**
 * Browser-side face recognition using face-api.js
 *
 * Runs entirely in the browser — no backend needed for the actual
 * face comparison. The 128-dim face descriptor is stored in the
 * backend (encrypted) and retrieved for comparison here.
 *
 * Models loaded from /public/models/ (served as static files).
 */

let modelsLoaded = false;
let loadingPromise: Promise<void> | null = null;

export async function loadFaceModels(): Promise<void> {
  if (modelsLoaded) return;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const faceapi = await import("face-api.js");
    const MODEL_URL = "/models";
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);
    modelsLoaded = true;
  })();

  return loadingPromise;
}

export interface FaceDescriptorResult {
  descriptor: number[];       // 128-dim Float32Array as plain array
  confidence: number;         // detection score 0-1
  box: { x: number; y: number; width: number; height: number };
}

/**
 * Extract a 128-dim face descriptor from an HTMLVideoElement or HTMLImageElement.
 * Returns null if no face is detected.
 */
export async function extractDescriptor(
  input: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
): Promise<FaceDescriptorResult | null> {
  await loadFaceModels();
  const faceapi = await import("face-api.js");

  const detection = await faceapi
    .detectSingleFace(input as any, new faceapi.TinyFaceDetectorOptions({ inputSize: 320 }))
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!detection) return null;

  return {
    descriptor: Array.from(detection.descriptor),
    confidence: detection.detection.score,
    box: {
      x: detection.detection.box.x,
      y: detection.detection.box.y,
      width: detection.detection.box.width,
      height: detection.detection.box.height,
    },
  };
}

/**
 * Compute Euclidean distance between two 128-dim descriptors.
 * face-api.js uses L2 distance (not cosine similarity).
 * Typical threshold: < 0.6 = same person.
 */
export function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length) return 999;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] - b[i]) ** 2;
  }
  return Math.sqrt(sum);
}

/**
 * Convert L2 distance to a 0-100% similarity score.
 * Distance 0 = 100%, distance 0.6 (threshold) = ~50%, distance > 1.0 = 0%.
 */
export function distanceToSimilarity(distance: number): number {
  // Clamp to [0, 1] similarity scale
  const similarity = Math.max(0, 1 - distance / 1.0);
  return Math.round(similarity * 1000) / 1000; // 3 decimal places
}

export const MATCH_THRESHOLD_DISTANCE = 0.55; // below this = same person
