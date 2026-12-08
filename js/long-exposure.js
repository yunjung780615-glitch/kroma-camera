/**
 * KROMA X — Slow-Shutter Multi-Frame Long Exposure Stacking Engine
 * Accumulates real video / scene frames in Float32 precision over 0.5s–30s with live countdown,
 * developing viewfinder preview, Average (silky water) / Lighten (light trails) / Hybrid blend modes,
 * and Bulb-style early stop support.
 */

import {
  APERTURE_STOPS,
  applyFilmSimulationToImageData,
  computeExposureGain
} from './film-recipes.js';
import { DEMO_SCENES } from './demo-scenes.js';

export class LongExposureEngine {
  constructor(cameraEngine) {
    this.camera = cameraEngine;
    this.active = false;
    this.stopRequested = false;
    this.rafId = null;

    this.accumCanvas = document.createElement('canvas');
    this.accumCtx = this.accumCanvas.getContext('2d', { willReadFrequently: true });
  }

  /**
   * Run a multi-frame long exposure capture.
   * @param {object} state Current camera state
   * @param {number} durationSeconds Shutter duration (0.5 - 30)
   * @param {object} callbacks { onProgress({ elapsed, remaining, progress, frames }), onComplete(result), onCancel() }
   */
  start(state, durationSeconds, callbacks = {}) {
    if (this.active) return;

    const maxEdge = this.camera.isLiveCamera ? 1280 : 1200;
    const { width, height } = this.camera.getFrameDimensions(state.aspectRatioId, maxEdge, state.orientation);
    this.accumCanvas.width = width;
    this.accumCanvas.height = height;

    // Ensure display canvas matches aspect ratio during live developing preview
    const previewDims = this.camera.getFrameDimensions(state.aspectRatioId, 540, state.orientation);
    this.camera.canvas.width = previewDims.width;
    this.camera.canvas.height = previewDims.height;

    const pixelCount = width * height * 4;
    const avgBuffer = new Float32Array(pixelCount);
    const maxBuffer = new Float32Array(pixelCount);
    const outImgData = this.accumCtx.createImageData(width, height);

    const blendMode = state.longExpBlend || 'average'; // 'average' | 'lighten' | 'hybrid'
    const startTime = performance.now();
    const durationMs = Math.max(500, durationSeconds * 1000);
    let frames = 0;

    this.active = true;
    this.stopRequested = false;

    const demoScene = DEMO_SCENES.find((s) => s.id === state.demoSceneId);
    const baseEV = this.camera.isLiveCamera ? 9.0 : (demoScene ? demoScene.baseEV : 9.0);
    const { gain, effectiveISO } = computeExposureGain(state, baseEV);

    const composeBufferToImageData = (applyFilm) => {
      const out = outImgData.data;
      const invF = frames > 0 ? 1 / frames : 1;

      if (blendMode === 'lighten') {
        for (let i = 0; i < pixelCount; i += 4) {
          // Soft blend 20% average base + 80% peak highlights so dark areas stay clean and noise-free
          out[i] = Math.min(255, avgBuffer[i] * invF * 0.22 + maxBuffer[i] * 0.88);
          out[i + 1] = Math.min(255, avgBuffer[i + 1] * invF * 0.22 + maxBuffer[i + 1] * 0.88);
          out[i + 2] = Math.min(255, avgBuffer[i + 2] * invF * 0.22 + maxBuffer[i + 2] * 0.88);
          out[i + 3] = 255;
        }
      } else if (blendMode === 'hybrid') {
        for (let i = 0; i < pixelCount; i += 4) {
          out[i] = Math.min(255, avgBuffer[i] * invF * 0.58 + maxBuffer[i] * 0.56);
          out[i + 1] = Math.min(255, avgBuffer[i + 1] * invF * 0.58 + maxBuffer[i + 1] * 0.56);
          out[i + 2] = Math.min(255, avgBuffer[i + 2] * invF * 0.58 + maxBuffer[i + 2] * 0.56);
          out[i + 3] = 255;
        }
      } else {
        // Pure average accumulation for silky smooth waterfalls, clouds & crowd removal
        for (let i = 0; i < pixelCount; i += 4) {
          out[i] = avgBuffer[i] * invF;
          out[i + 1] = avgBuffer[i + 1] * invF;
          out[i + 2] = avgBuffer[i + 2] * invF;
          out[i + 3] = 255;
        }
      }

      if (applyFilm) {
        applyFilmSimulationToImageData(outImgData, state, {
          exposureGain: gain,
          effectiveISO,
          applyGrain: true,
          applyVignette: true,
          aperture: APERTURE_STOPS[state.apertureIndex] || 2.0,
          frameSeed: frames * 97
        });
      }
      this.accumCtx.putImageData(outImgData, 0, 0);
    };

    const step = (now) => {
      if (!this.active) return;

      // Capture raw source frame into accumulation scratch canvas
      this.camera.drawRawSourceToContext(this.accumCtx, width, height, state, 0);
      const frameData = this.accumCtx.getImageData(0, 0, width, height).data;
      frames++;

      if (frames === 1) {
        for (let i = 0; i < pixelCount; i += 4) {
          avgBuffer[i] = frameData[i];
          avgBuffer[i + 1] = frameData[i + 1];
          avgBuffer[i + 2] = frameData[i + 2];
          maxBuffer[i] = frameData[i];
          maxBuffer[i + 1] = frameData[i + 1];
          maxBuffer[i + 2] = frameData[i + 2];
        }
      } else {
        for (let i = 0; i < pixelCount; i += 4) {
          const r = frameData[i];
          const g = frameData[i + 1];
          const b = frameData[i + 2];
          avgBuffer[i] += r;
          avgBuffer[i + 1] += g;
          avgBuffer[i + 2] += b;

          // Peak luminance check for clean multi-color light trails without color clipping artifacts
          const prevLuma = maxBuffer[i] * 0.3 + maxBuffer[i + 1] * 0.59 + maxBuffer[i + 2] * 0.11;
          const curLuma = r * 0.3 + g * 0.59 + b * 0.11;
          if (curLuma > prevLuma) {
            maxBuffer[i] = r;
            maxBuffer[i + 1] = g;
            maxBuffer[i + 2] = b;
          }
        }
      }

      const elapsedMs = now - startTime;
      const progress = Math.min(1, elapsedMs / durationMs);
      const remaining = Math.max(0, (durationMs - elapsedMs) / 1000);

      // Show live developing progress on main viewfinder every 2 frames
      if (frames === 1 || frames % 2 === 0 || progress >= 1 || this.stopRequested) {
        composeBufferToImageData(true);
        this.camera.ctx.drawImage(
          this.accumCanvas,
          0,
          0,
          width,
          height,
          0,
          0,
          this.camera.canvas.width,
          this.camera.canvas.height
        );
      }

      if (callbacks.onProgress) {
        callbacks.onProgress({
          elapsed: elapsedMs / 1000,
          remaining,
          progress,
          frames
        });
      }

      if (elapsedMs >= durationMs || this.stopRequested) {
        this.active = false;
        // Final full-quality render with Fujifilm color pipeline
        composeBufferToImageData(true);
        const dataUrl = this.accumCanvas.toDataURL('image/jpeg', 0.95);
        if (callbacks.onComplete) {
          callbacks.onComplete({
            dataUrl,
            width,
            height,
            frames,
            actualSeconds: Math.max(0.5, Number((elapsedMs / 1000).toFixed(1))),
            blendMode
          });
        }
        return;
      }

      this.rafId = requestAnimationFrame(step);
    };

    this.rafId = requestAnimationFrame(step);
  }

  /**
   * Bulb-style early completion: finishes immediately and preserves all stacked frames so far.
   */
  stopEarly() {
    if (this.active) {
      this.stopRequested = true;
    }
  }

  cancel() {
    this.active = false;
    this.stopRequested = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
