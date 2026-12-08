/**
 * KROMA X — WebRTC Multi-Lens Camera Engine & Real-Time Film Pipeline
 * Supports smart 0.5x / 1x / 2x / 3x lens switching (hardware zoom range, discrete physical lenses,
 * or seamless digital sensor crop fallback) + hardware ISO / Shutter / WB / Torch constraints.
 */

import {
  APERTURE_STOPS,
  ASPECT_RATIOS,
  ISO_STOPS,
  LENS_PRESETS,
  SHUTTER_STOPS,
  applyFilmSimulationToImageData,
  computeExposureGain
} from './film-recipes.js';
import { DEMO_SCENES, DemoSceneRenderer } from './demo-scenes.js';

export class CameraEngine {
  constructor(videoEl, canvasEl) {
    this.video = videoEl;
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d', { willReadFrequently: true });

    // Offscreen scratch buffer for clean source extraction & high-res capture
    this.workCanvas = document.createElement('canvas');
    this.workCtx = this.workCanvas.getContext('2d', { willReadFrequently: true });

    this.demoRenderer = new DemoSceneRenderer();
    this.stream = null;
    this.videoTrack = null;
    this.capabilities = {};
    this.devices = [];
    this.rearLensMap = {}; // Maps '0.5x' | '1x' | '2x' | '3x' -> deviceId if discrete lenses exist
    this.facingMode = 'environment';
    this.currentDeviceId = null;

    this.isLiveCamera = false;
    this.cameraError = null;
    this.torchOn = false;
    this.lensModeLabel = 'DEMO'; // 'OPT' | 'PHY' | 'DIG' | 'DEMO'
    this.digitalZoom = 1.0;
    this.targetDigitalZoom = 1.0;
    this.frameCounter = 0;

    // Live histogram bins (64 luma buckets)
    this.histogram = new Uint32Array(64);
    this.lastMeterEV = 0;
  }

  /**
   * Attempt to start real rear camera & detect physical multi-lens hardware.
   */
  async startCamera(preferredDeviceId = null, facingMode = 'environment') {
    this.stopCamera();
    this.facingMode = facingMode;
    this.cameraError = null;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.cameraError = '此瀏覽器不支援相機存取（需使用 HTTPS 或現代行動瀏覽器）';
      this.isLiveCamera = false;
      this.lensModeLabel = 'DEMO';
      return false;
    }

    const videoConstraints = preferredDeviceId
      ? {
          deviceId: { exact: preferredDeviceId },
          width: { ideal: 1920 },
          height: { ideal: 1440 }
        }
      : {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1440 }
        };

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false
      });

      this.video.srcObject = this.stream;
      await this.video.play();

      const [track] = this.stream.getVideoTracks();
      this.videoTrack = track || null;
      this.currentDeviceId = track?.getSettings?.()?.deviceId || preferredDeviceId;
      this.capabilities = track?.getCapabilities ? track.getCapabilities() : {};
      this.isLiveCamera = true;

      await this.enumerateLenses();
      return true;
    } catch (err) {
      this.cameraError = err?.name === 'NotAllowedError'
        ? '尚未授予相機權限，已切換至攝影棚模擬取景模式'
        : '無法存取實體相機，已啟用攝影棚模擬取景模式';
      this.isLiveCamera = false;
      this.lensModeLabel = 'DEMO';
      return false;
    }
  }

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.videoTrack = null;
    this.isLiveCamera = false;
    this.torchOn = false;
  }

  /**
   * Enumerate physical camera lenses and map ultra-wide / wide / telephoto if exposed by OS.
   */
  async enumerateLenses() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      this.devices = all.filter((d) => d.kind === 'videoinput');
      this.rearLensMap = {};

      const rearDevices = this.devices.filter((d) => {
        const lbl = (d.label || '').toLowerCase();
        return !lbl.includes('front') && !lbl.includes('user') && !lbl.includes('前置');
      });

      for (const dev of rearDevices) {
        const lbl = (dev.label || '').toLowerCase();
        if (lbl.includes('ultra') || lbl.includes('0.5') || lbl.includes('超廣')) {
          this.rearLensMap['0.5x'] = dev.deviceId;
        } else if (lbl.includes('tele') || lbl.includes('3x') || lbl.includes('望遠') || lbl.includes('長焦')) {
          this.rearLensMap['3x'] = dev.deviceId;
        } else if (lbl.includes('wide') || lbl.includes('back') || lbl.includes('0')) {
          if (!this.rearLensMap['1x']) this.rearLensMap['1x'] = dev.deviceId;
        }
      }

      // Fallback heuristic for Android Chrome multi-camera lists when labels are generic ("camera2 0, facing back")
      if (rearDevices.length >= 2 && !this.rearLensMap['0.5x']) {
        this.rearLensMap['1x'] = this.rearLensMap['1x'] || rearDevices[0].deviceId;
        // On many Android phones, the 2nd or 3rd rear camera is ultra-wide or tele
        if (rearDevices.length >= 3) {
          this.rearLensMap['0.5x'] = rearDevices[2].deviceId;
          this.rearLensMap['3x'] = this.rearLensMap['3x'] || rearDevices[1].deviceId;
        }
      }
    } catch {
      // Ignore enumeration errors
    }
  }

  /**
   * Smart Multi-Lens Switcher (0.5x / 1x / 2x / 3x)
   * Priority 1: Native unified optical zoom capability (track.getCapabilities().zoom)
   * Priority 2: Physical rear camera deviceId switch
   * Priority 3: Seamless digital crop / wide FOV fallback
   */
  async setLens(lensId) {
    const preset = LENS_PRESETS.find((l) => l.id === lensId) || LENS_PRESETS[1];
    const desiredZoom = preset.zoomFactor;

    if (!this.isLiveCamera || !this.videoTrack) {
      this.targetDigitalZoom = desiredZoom;
      this.lensModeLabel = 'DEMO';
      return { mode: 'DEMO', preset };
    }

    const caps = this.capabilities || {};

    // Strategy 1: Native hardware optical zoom supports target factor directly
    if (caps.zoom && typeof caps.zoom.min === 'number' && typeof caps.zoom.max === 'number') {
      if (desiredZoom >= caps.zoom.min && desiredZoom <= caps.zoom.max) {
        try {
          await this.videoTrack.applyConstraints({
            advanced: [{ zoom: desiredZoom }]
          });
          this.targetDigitalZoom = 1.0;
          this.lensModeLabel = 'OPT';
          return { mode: 'OPT', preset };
        } catch {
          // Fall through to physical/digital fallback
        }
      }
    }

    // Strategy 2: Discrete physical lens switch for rear cameras
    if (this.facingMode === 'environment' && this.rearLensMap[lensId]) {
      const targetDeviceId = this.rearLensMap[lensId];
      if (targetDeviceId && targetDeviceId !== this.currentDeviceId) {
        const ok = await this.startCamera(targetDeviceId, 'environment');
        if (ok) {
          this.targetDigitalZoom = 1.0;
          this.lensModeLabel = 'PHY';
          return { mode: 'PHY', preset };
        }
      }
    }

    // Strategy 3: Hybrid hardware max zoom + crisp digital sensor crop
    let hardwareZoomApplied = 1.0;
    if (caps.zoom && desiredZoom > 1.0) {
      const clampedHw = Math.max(caps.zoom.min, Math.min(caps.zoom.max, desiredZoom));
      try {
        await this.videoTrack.applyConstraints({ advanced: [{ zoom: clampedHw }] });
        hardwareZoomApplied = clampedHw;
      } catch {
        hardwareZoomApplied = 1.0;
      }
    } else if (caps.zoom && desiredZoom <= 1.0) {
      const clampedHw = Math.max(caps.zoom.min, Math.min(caps.zoom.max, desiredZoom));
      try {
        await this.videoTrack.applyConstraints({ advanced: [{ zoom: clampedHw }] });
        hardwareZoomApplied = clampedHw;
      } catch {
        hardwareZoomApplied = 1.0;
      }
    }

    this.targetDigitalZoom = desiredZoom >= 1 ? Math.max(1, desiredZoom / hardwareZoomApplied) : desiredZoom;
    this.lensModeLabel = hardwareZoomApplied === desiredZoom ? 'OPT' : 'DIG';
    return { mode: this.lensModeLabel, preset };
  }

  async toggleFacingMode() {
    const next = this.facingMode === 'environment' ? 'user' : 'environment';
    return this.startCamera(null, next);
  }

  async cycleDevice() {
    if (this.devices.length <= 1) return this.toggleFacingMode();
    const idx = this.devices.findIndex((d) => d.deviceId === this.currentDeviceId);
    const nextDev = this.devices[(idx + 1) % this.devices.length];
    return this.startCamera(nextDev.deviceId, this.facingMode);
  }

  async toggleTorch() {
    if (!this.videoTrack || !this.capabilities?.torch) return false;
    try {
      this.torchOn = !this.torchOn;
      await this.videoTrack.applyConstraints({ advanced: [{ torch: this.torchOn }] });
      return this.torchOn;
    } catch {
      this.torchOn = false;
      return false;
    }
  }

  /**
   * Push supported manual exposure constraints (ISO / ExposureTime / EV / ColorTemp) to mobile camera hardware.
   */
  async syncHardwareExposure(state) {
    if (!this.isLiveCamera || !this.videoTrack || !this.capabilities) return;
    const caps = this.capabilities;
    const adv = {};

    const isoObj = ISO_STOPS[state.isoIndex];
    const shutterObj = SHUTTER_STOPS[state.shutterIndex];

    if (caps.exposureMode) {
      if (state.exposureMode === 'M' && caps.exposureMode.includes('manual')) {
        adv.exposureMode = 'manual';
      } else if (caps.exposureMode.includes('continuous')) {
        adv.exposureMode = 'continuous';
      }
    }

    if (caps.iso && isoObj && isoObj.value > 0) {
      const clamped = Math.max(caps.iso.min, Math.min(caps.iso.max, isoObj.value));
      adv.iso = clamped;
    }

    if (caps.exposureTime && shutterObj && !shutterObj.longExp && state.exposureMode === 'M') {
      // MediaStreamTrack exposureTime unit is typically 100 microseconds (1e-4 s)
      const units = Math.round(shutterObj.seconds * 10000);
      adv.exposureTime = Math.max(caps.exposureTime.min, Math.min(caps.exposureTime.max, units));
    }

    if (caps.whiteBalanceMode) {
      if (state.wbPreset === 'auto' && caps.whiteBalanceMode.includes('continuous')) {
        adv.whiteBalanceMode = 'continuous';
      } else if (caps.whiteBalanceMode.includes('manual') && caps.colorTemperature) {
        adv.whiteBalanceMode = 'manual';
        adv.colorTemperature = Math.max(
          caps.colorTemperature.min,
          Math.min(caps.colorTemperature.max, state.wbKelvin)
        );
      }
    }

    if (Object.keys(adv).length > 0) {
      try {
        await this.videoTrack.applyConstraints({ advanced: [adv] });
      } catch {
        // Silently ignore unsupported constraint combinations on specific handsets
      }
    }
  }

  /**
   * Request hardware autofocus re-trigger / point of interest when supported by handset.
   */
  async triggerHardwareFocus(nx, ny) {
    if (!this.isLiveCamera || !this.videoTrack || !this.capabilities) return;
    const caps = this.capabilities;
    const adv = {};
    if (caps.focusMode && caps.focusMode.includes('single-shot')) {
      adv.focusMode = 'single-shot';
    } else if (caps.focusMode && caps.focusMode.includes('continuous')) {
      adv.focusMode = 'continuous';
    }
    if (caps.pointsOfInterest) {
      adv.pointsOfInterest = [{ x: Math.max(0, Math.min(1, nx)), y: Math.max(0, Math.min(1, ny)) }];
    }
    if (Object.keys(adv).length > 0) {
      try {
        await this.videoTrack.applyConstraints({ advanced: [adv] });
      } catch {
        // Ignore unsupported AF point constraints
      }
    }
  }

  /**
   * Compute target canvas dimensions for the selected aspect ratio and orientation.
   */
  getFrameDimensions(aspectRatioId, maxLongEdge = 720, orientation = 'landscape') {
    const ar = ASPECT_RATIOS.find((a) => a.id === aspectRatioId) || ASPECT_RATIOS[0];
    let ratio = ar.ratio;
    // Allow portrait flip for 3:2, 4:3, 16:9 (keep 1:1 square and XPAN panoramic horizontal)
    if (orientation === 'portrait' && ar.id !== '1:1' && ar.id !== '65:24') {
      ratio = 1 / ratio;
    }
    let w, h;
    if (ratio >= 1) {
      w = maxLongEdge;
      h = Math.round(maxLongEdge / ratio);
    } else {
      h = maxLongEdge;
      w = Math.round(maxLongEdge * ratio);
    }
    return { width: w, height: h };
  }

  /**
   * Draw raw unprocessed source frame (either Live WebRTC Video or Studio Demo Scene) into target ctx.
   */
  drawRawSourceToContext(targetCtx, width, height, state, tiltDeg = 0) {
    // Smooth zoom interpolation
    this.digitalZoom += (this.targetDigitalZoom - this.digitalZoom) * 0.22;

    if (this.isLiveCamera && this.video.readyState >= 2 && this.video.videoWidth > 0) {
      const vw = this.video.videoWidth;
      const vh = this.video.videoHeight;
      const targetAspect = width / height;
      const srcAspect = vw / vh;

      let sx = 0, sy = 0, sw = vw, sh = vh;
      if (srcAspect > targetAspect) {
        sw = vh * targetAspect;
        sx = (vw - sw) * 0.5;
      } else {
        sh = vw / targetAspect;
        sy = (vh - sh) * 0.5;
      }

      // Apply digital zoom crop if > 1.0
      const z = Math.max(1.0, this.digitalZoom);
      if (z > 1.01) {
        const nsw = sw / z;
        const nsh = sh / z;
        sx += (sw - nsw) * 0.5;
        sy += (sh - nsh) * 0.5;
        sw = nsw;
        sh = nsh;
      }

      targetCtx.save();
      if (this.facingMode === 'user') {
        targetCtx.translate(width, 0);
        targetCtx.scale(-1, 1);
      }
      targetCtx.drawImage(this.video, sx, sy, sw, sh, 0, 0, width, height);
      targetCtx.restore();
    } else {
      const aperture = APERTURE_STOPS[state.apertureIndex] || 2.0;
      const lens = LENS_PRESETS.find((l) => l.id === state.lensId) || LENS_PRESETS[1];
      this.demoRenderer.render(targetCtx, width, height, state.demoSceneId, {
        aperture,
        zoomFactor: lens.zoomFactor,
        tiltDeg
      });
    }
  }

  /**
   * Render one real-time live viewfinder frame with Fujifilm color pipeline & update histogram.
   */
  renderLiveFrame(state, tiltDeg = 0) {
    const { width, height } = this.getFrameDimensions(state.aspectRatioId, 540, state.orientation);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    this.drawRawSourceToContext(this.ctx, width, height, state, tiltDeg);

    const demoScene = DEMO_SCENES.find((s) => s.id === state.demoSceneId);
    const baseEV = this.isLiveCamera ? 9.0 : (demoScene ? demoScene.baseEV : 9.0);
    const { meterEV, gain, effectiveISO } = computeExposureGain(state, baseEV);
    this.lastMeterEV = meterEV;

    const imgData = this.ctx.getImageData(0, 0, width, height);
    this.frameCounter++;

    applyFilmSimulationToImageData(imgData, state, {
      exposureGain: gain,
      effectiveISO,
      applyGrain: true,
      applyVignette: true,
      aperture: APERTURE_STOPS[state.apertureIndex] || 2.0,
      frameSeed: this.frameCounter
    });

    this.ctx.putImageData(imgData, 0, 0);

    // Update 64-bin luminance histogram every 3 frames for smooth performance
    if (this.frameCounter % 3 === 0) {
      this.updateHistogram(imgData.data);
    }
  }

  updateHistogram(rgba) {
    this.histogram.fill(0);
    // Sample every 16th pixel for ultra-fast histogram
    for (let i = 0; i < rgba.length; i += 64) {
      const luma = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
      this.histogram[luma >> 2]++;
    }
  }

  /**
   * Capture a crisp high-resolution single frame with full Fujifilm color science applied.
   */
  captureHighResPhoto(state) {
    const nativeLong = Math.max(this.video.videoWidth || 0, this.video.videoHeight || 0);
    const maxEdge = this.isLiveCamera ? Math.min(2048, Math.max(1440, nativeLong || 1600)) : 1600;
    const { width, height } = this.getFrameDimensions(state.aspectRatioId, maxEdge, state.orientation);
    this.workCanvas.width = width;
    this.workCanvas.height = height;

    this.drawRawSourceToContext(this.workCtx, width, height, state, 0);

    const demoScene = DEMO_SCENES.find((s) => s.id === state.demoSceneId);
    const baseEV = this.isLiveCamera ? 9.0 : (demoScene ? demoScene.baseEV : 9.0);
    const { gain, effectiveISO } = computeExposureGain(state, baseEV);

    const imgData = this.workCtx.getImageData(0, 0, width, height);
    applyFilmSimulationToImageData(imgData, state, {
      exposureGain: gain,
      effectiveISO,
      applyGrain: true,
      applyVignette: true,
      aperture: APERTURE_STOPS[state.apertureIndex] || 2.0,
      frameSeed: Date.now() & 0xffff
    });
    this.workCtx.putImageData(imgData, 0, 0);

    return {
      dataUrl: this.workCanvas.toDataURL('image/jpeg', 0.94),
      width,
      height
    };
  }
}
