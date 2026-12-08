/**
 * KROMA X — Main Camera Controller, Tactile Dial UI, Gallery Studio & PWA Manager
 */

import {
  APERTURE_STOPS,
  ASPECT_RATIOS,
  DEFAULT_CAMERA_STATE,
  EV_STOPS,
  FILM_SIMULATIONS,
  ISO_STOPS,
  LENS_PRESETS,
  SHUTTER_STOPS,
  WB_PRESETS,
  getFilmById
} from './film-recipes.js';
import {
  deletePhotoFromVault,
  extractSlotPayload,
  listPhotosFromVault,
  loadCameraState,
  loadCustomSlots,
  saveCameraState,
  saveCustomSlots,
  savePhotoToVault
} from './storage.js';
import { DEMO_SCENES } from './demo-scenes.js';
import { CameraEngine } from './camera-engine.js';
import { LongExposureEngine } from './long-exposure.js';
import { FRAME_STYLES, composeExifFrameCanvas, exportFramedPhoto } from './exif-frame.js';

const EXPOSURE_MODES = ['M', 'A', 'S', 'P'];
const GRID_MODES = [
  { id: 'thirds', label: '九宮格' },
  { id: 'golden', label: '黃金比例' },
  { id: 'cross', label: '十字準星' },
  { id: 'off', label: '關閉' }
];
const BLEND_MODES = [
  { id: 'average', label: '平均絲滑' },
  { id: 'lighten', label: '光軌疊加' },
  { id: 'hybrid', label: '夜拍混合' }
];

const SHUTTER_RING_CIRCUMFERENCE = 2 * Math.PI * 36; // 226.19

class KromaCameraApp {
  constructor() {
    this.state = loadCameraState();
    this.customSlots = loadCustomSlots();
    this.activePanel = 'film';
    this.photos = [];
    this.selectedPhotoId = null;
    this.soundEnabled = true;
    this.deviceTiltDeg = 0;
    this.isTimerRunning = false;
    this.deferredInstallPrompt = null;
    this.saveDebounce = null;
    this.toastTimer = null;

    this.bindElements();
    this.camera = new CameraEngine(this.els.liveVideo, this.els.viewfinderCanvas);
    this.longExp = new LongExposureEngine(this.camera);

    this.initEventListeners();
    this.initOrientationSensor();
    this.initPWA();
    this.bootstrap();
  }

  bindElements() {
    const $ = (id) => document.getElementById(id);
    this.els = {
      liveVideo: $('liveVideo'),
      viewfinderCanvas: $('viewfinderCanvas'),
      viewfinderFrame: $('viewfinderFrame'),
      vfGridSvg: $('vfGridSvg'),
      histogramBox: $('histogramBox'),
      histogramCanvas: $('histogramCanvas'),
      horizonLevel: $('horizonLevel'),
      horizonBar: $('horizonBar'),
      afReticle: $('afReticle'),
      afReticleTag: $('afReticleTag'),
      longExpOverlay: $('longExpOverlay'),
      leTimerText: $('leTimerText'),
      leMetaText: $('leMetaText'),
      timerCountdown: $('timerCountdown'),
      shutterFlash: $('shutterFlash'),
      filmCodeChip: $('filmCodeChip'),
      filmNameChip: $('filmNameChip'),
      longExpPill: $('longExpPill'),
      longExpPillText: $('longExpPillText'),
      meterNeedle: $('meterNeedle'),
      meterEvReadout: $('meterEvReadout'),
      lensTechBadge: $('lensTechBadge'),

      modeBtn: $('modeBtn'),
      sourceToggleBtn: $('sourceToggleBtn'),
      sourceLabel: $('sourceLabel'),
      aspectBtn: $('aspectBtn'),
      flipCamBtn: $('flipCamBtn'),
      toolsBtn: $('toolsBtn'),

      valAperture: $('valAperture'),
      valShutter: $('valShutter'),
      valIso: $('valIso'),
      valEv: $('valEv'),
      valWb: $('valWb'),
      valFilm: $('valFilm'),
      tabShutter: $('tabShutter'),
      dialPanel: $('dialPanel'),

      galleryOpenBtn: $('galleryOpenBtn'),
      galleryThumbPlaceholder: $('galleryThumbPlaceholder'),
      galleryThumbImg: $('galleryThumbImg'),
      galleryCountBadge: $('galleryCountBadge'),
      shutterBtn: $('shutterBtn'),
      shutterProgressArc: $('shutterProgressArc'),
      iqDrawerBtn: $('iqDrawerBtn'),

      iqSheet: $('iqSheet'),
      recipeSliders: $('recipeSliders'),
      resetRecipeBtn: $('resetRecipeBtn'),
      wbShiftPad: $('wbShiftPad'),
      wbShiftDot: $('wbShiftDot'),
      wbShiftReadout: $('wbShiftReadout'),
      resetWbShiftBtn: $('resetWbShiftBtn'),
      wbKelvinRange: $('wbKelvinRange'),
      wbKelvinVal: $('wbKelvinVal'),
      customSlotsList: $('customSlotsList'),

      toolsSheet: $('toolsSheet'),
      sceneSelectorGrid: $('sceneSelectorGrid'),
      enableLiveCamBtn: $('enableLiveCamBtn'),
      helperToolsGrid: $('helperToolsGrid'),
      pwaStatusText: $('pwaStatusText'),
      pwaInstallBtn: $('pwaInstallBtn'),

      galleryStudio: $('galleryStudio'),
      closeStudioBtn: $('closeStudioBtn'),
      framePreviewCanvas: $('framePreviewCanvas'),
      studioEmptyState: $('studioEmptyState'),
      galleryFilmstrip: $('galleryFilmstrip'),
      frameStyleGrid: $('frameStyleGrid'),
      exifModelInput: $('exifModelInput'),
      exifSubtitleInput: $('exifSubtitleInput'),
      frameOptionChips: $('frameOptionChips'),
      exportJpgBtn: $('exportJpgBtn'),
      exportPngBtn: $('exportPngBtn'),
      sharePhotoBtn: $('sharePhotoBtn'),
      deletePhotoBtn: $('deletePhotoBtn'),
      toastEl: $('toastEl')
    };
  }

  async bootstrap() {
    this.photos = await listPhotosFromVault();
    if (this.photos.length > 0) {
      this.selectedPhotoId = this.photos[0].id;
    }

    this.syncAllUI();
    this.renderGalleryThumbnail();

    // Auto-start live camera only on mobile/HTTPS secure context when user toggles or on touch devices
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile && window.isSecureContext && navigator.mediaDevices?.getUserMedia) {
      const ok = await this.camera.startCamera(null, 'environment');
      if (ok) {
        await this.camera.setLens(this.state.lensId);
        await this.camera.syncHardwareExposure(this.state);
      }
      this.updateSourceIndicator();
    } else {
      await this.camera.setLens(this.state.lensId);
      this.updateSourceIndicator();
    }

    this.startRenderLoop();
  }

  /* ==================== Persistence (Auto-Save) ==================== */

  persistState(markSlotModified = false) {
    if (markSlotModified && this.state.activeSlot !== 'BASE') {
      this.state.slotModified = true;
    }
    clearTimeout(this.saveDebounce);
    this.saveDebounce = setTimeout(() => {
      saveCameraState(this.state);
    }, 120);
    this.camera.syncHardwareExposure(this.state);
  }

  showToast(message) {
    this.els.toastEl.textContent = message;
    this.els.toastEl.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.els.toastEl.classList.remove('visible');
    }, 2200);
  }

  /* ==================== Render Loop ==================== */

  startRenderLoop() {
    const histCtx = this.els.histogramCanvas.getContext('2d');
    const tick = () => {
      if (!this.longExp.active) {
        this.camera.renderLiveFrame(this.state, this.camera.isLiveCamera ? 0 : this.deviceTiltDeg * 0.25);
        this.updateExposureMeterUI();
        if (this.state.showHistogram) {
          this.drawHistogram(histCtx);
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  drawHistogram(ctx) {
    const w = this.els.histogramCanvas.width;
    const h = this.els.histogramCanvas.height;
    const bins = this.camera.histogram;

    ctx.clearRect(0, 0, w, h);
    let maxVal = 1;
    for (let i = 0; i < bins.length; i++) {
      if (bins[i] > maxVal) maxVal = bins[i];
    }

    const barW = w / bins.length;
    ctx.fillStyle = 'rgba(242, 239, 233, 0.78)';
    for (let i = 0; i < bins.length; i++) {
      const barH = Math.max(1, (bins[i] / maxVal) * (h - 2));
      ctx.fillRect(i * barW, h - barH, Math.max(1, barW - 0.4), barH);
    }
  }

  updateExposureMeterUI() {
    const ev = this.camera.lastMeterEV;
    const clamped = Math.max(-3, Math.min(3, ev));
    const pct = ((clamped + 3) / 6) * 100;
    this.els.meterNeedle.style.left = `${8 + pct * 0.84}%`;
    const sign = clamped > 0.05 ? '+' : '';
    this.els.meterEvReadout.textContent = `${sign}${clamped.toFixed(1)} EV`;
    this.els.meterNeedle.style.background =
      Math.abs(clamped) < 0.35 ? '#22c55e' : (Math.abs(clamped) > 2.2 ? '#ef4444' : '#e87722');
  }

  /* ==================== Event Wiring ==================== */

  initEventListeners() {
    // Exposure Mode PASM cycle
    this.els.modeBtn.addEventListener('click', () => {
      const idx = EXPOSURE_MODES.indexOf(this.state.exposureMode);
      this.state.exposureMode = EXPOSURE_MODES[(idx + 1) % EXPOSURE_MODES.length];
      this.persistState(true);
      this.syncTopBar();
      const modeNames = { M: 'M 手動曝光', A: 'A 光圈先決', S: 'S 快門先決', P: 'P 程式自動' };
      this.showToast(`曝光模式：${modeNames[this.state.exposureMode]}`);
    });

    // Quick C1–C3 custom recipe bank recall
    document.querySelectorAll('.slot-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slotId = btn.dataset.slot;
        if (this.state.activeSlot === slotId && !this.state.slotModified) {
          this.openSheet('iqSheet');
          return;
        }
        this.recallCustomSlot(slotId);
      });
    });

    // Live camera vs Studio toggle
    this.els.sourceToggleBtn.addEventListener('click', async () => {
      if (this.camera.isLiveCamera) {
        this.camera.stopCamera();
        await this.camera.setLens(this.state.lensId);
        this.updateSourceIndicator();
        this.showToast('已切換至攝影棚模擬取景模式');
      } else {
        await this.tryEnableLiveCamera();
      }
    });

    // Aspect ratio cycle
    this.els.aspectBtn.addEventListener('click', () => {
      const idx = ASPECT_RATIOS.findIndex((a) => a.id === this.state.aspectRatioId);
      const next = ASPECT_RATIOS[(idx + 1) % ASPECT_RATIOS.length];
      this.state.aspectRatioId = next.id;
      this.persistState(false);
      this.syncTopBar();
      this.renderGridOverlay();
      this.showToast(`畫幅切換：${next.label}（${next.desc}）`);
    });

    // Flip front/rear or cycle physical lenses
    this.els.flipCamBtn.addEventListener('click', async () => {
      if (this.camera.isLiveCamera) {
        await this.camera.toggleFacingMode();
        await this.camera.setLens(this.state.lensId);
        this.updateSourceIndicator();
        this.showToast(this.camera.facingMode === 'user' ? '已切換至前鏡頭' : '已切換至主鏡頭');
      } else {
        // In demo mode, cycle through the 3 studio test scenes
        const idx = DEMO_SCENES.findIndex((s) => s.id === this.state.demoSceneId);
        const next = DEMO_SCENES[(idx + 1) % DEMO_SCENES.length];
        this.state.demoSceneId = next.id;
        this.persistState(false);
        this.showToast(`模擬棚場景：${next.name}`);
      }
    });

    // Multi-lens 0.5x / 1x / 2x / 3x buttons
    document.querySelectorAll('.lens-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const lensId = btn.dataset.lens;
        this.state.lensId = lensId;
        this.persistState(false);
        const res = await this.camera.setLens(lensId);
        this.syncLensSwitcher();
        const modeDesc = { OPT: '光學變焦', PHY: '實體鏡頭', DIG: '高解析裁切', DEMO: '模擬焦段' };
        this.showToast(`${res.preset.label} · ${res.preset.focalEq}mm（${modeDesc[res.mode]}）`);
      });
    });

    // Tap-to-Focus on Viewfinder (with hardware AF point support)
    this.els.viewfinderFrame.addEventListener('click', (e) => {
      if (e.target.closest('.lens-switcher')) return;
      const rect = this.els.viewfinderFrame.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this.triggerAfReticle(x, y);
      this.camera.triggerHardwareFocus(x / rect.width, y / rect.height);
    });

    // Two-finger pinch-to-zoom across 0.5x / 1x / 2x / 3x lenses on mobile touchscreens
    let pinchStartDist = 0;
    let pinchStartIndex = 1;
    this.els.viewfinderFrame.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDist = Math.hypot(dx, dy);
        pinchStartIndex = Math.max(0, LENS_PRESETS.findIndex((l) => l.id === this.state.lensId));
      }
    }, { passive: true });

    this.els.viewfinderFrame.addEventListener('touchmove', async (e) => {
      if (e.touches.length === 2 && pinchStartDist > 0) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const ratio = Math.hypot(dx, dy) / pinchStartDist;
        let nextIdx = pinchStartIndex;
        if (ratio > 1.32) nextIdx = Math.min(LENS_PRESETS.length - 1, pinchStartIndex + 1);
        else if (ratio < 0.74) nextIdx = Math.max(0, pinchStartIndex - 1);
        const targetLens = LENS_PRESETS[nextIdx];
        if (targetLens && targetLens.id !== this.state.lensId) {
          pinchStartDist = Math.hypot(dx, dy);
          pinchStartIndex = nextIdx;
          this.state.lensId = targetLens.id;
          this.persistState(false);
          const res = await this.camera.setLens(targetLens.id);
          this.syncLensSwitcher();
          this.showToast(`${res.preset.label} · ${res.preset.focalEq}mm`);
        }
      }
    }, { passive: true });

    // Telemetry Tabs (Aperture / Shutter / ISO / EV / WB / Film)
    document.querySelectorAll('.telemetry-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activePanel = tab.dataset.panel;
        document.querySelectorAll('.telemetry-tab').forEach((t) =>
          t.classList.toggle('active', t.dataset.panel === this.activePanel)
        );
        this.renderDialPanel();
      });
    });

    // Shutter button
    this.els.shutterBtn.addEventListener('click', () => this.handleShutterPress());

    // Open Drawers
    this.els.iqDrawerBtn.addEventListener('click', () => {
      this.renderIqDrawer();
      this.openSheet('iqSheet');
    });

    this.els.toolsBtn.addEventListener('click', () => {
      this.renderToolsDrawer();
      this.openSheet('toolsSheet');
    });

    // Close sheets
    document.querySelectorAll('.sheet-close[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeSheet(btn.dataset.close));
    });
    document.querySelectorAll('.sheet-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.remove('open');
      });
    });

    // IQ Drawer controls
    this.els.resetRecipeBtn.addEventListener('click', () => {
      this.state.recipe = { ...DEFAULT_CAMERA_STATE.recipe };
      this.persistState(true);
      this.renderIqDrawer();
      this.showToast('已重設底片微調參數');
    });

    this.els.resetWbShiftBtn.addEventListener('click', () => {
      this.state.wbShiftR = 0;
      this.state.wbShiftB = 0;
      this.persistState(true);
      this.syncWbPadUI();
    });

    this.els.wbKelvinRange.addEventListener('input', (e) => {
      this.state.wbPreset = 'custom';
      this.state.wbKelvin = Number(e.target.value);
      this.persistState(true);
      this.syncTelemetryValues();
      this.syncWbPadUI();
      if (this.activePanel === 'wb') this.renderDialPanel();
    });

    this.initWbShiftPad();

    // Tools Drawer Live Camera Button
    this.els.enableLiveCamBtn.addEventListener('click', async () => {
      await this.tryEnableLiveCamera();
      this.closeSheet('toolsSheet');
    });

    // Gallery & EXIF Frame Studio
    this.els.galleryOpenBtn.addEventListener('click', () => this.openGalleryStudio());
    this.els.closeStudioBtn.addEventListener('click', () => this.els.galleryStudio.classList.remove('open'));

    this.els.exifModelInput.addEventListener('input', (e) => {
      this.state.exifFrame.cameraModel = e.target.value;
      this.persistState(false);
      this.renderExifStudioPreview();
    });

    this.els.exifSubtitleInput.addEventListener('input', (e) => {
      this.state.exifFrame.subtitle = e.target.value;
      this.persistState(false);
      this.renderExifStudioPreview();
    });

    this.els.exportJpgBtn.addEventListener('click', () => this.handleExport('jpeg', false));
    this.els.exportPngBtn.addEventListener('click', () => this.handleExport('png', false));
    this.els.sharePhotoBtn.addEventListener('click', () => this.handleExport('jpeg', true));
    this.els.deletePhotoBtn.addEventListener('click', () => this.handleDeleteSelectedPhoto());

    // Keyboard shortcuts on desktop (Space = Shutter, 1/2/3 = C1-C3)
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.handleShutterPress();
      } else if (e.key === '1') {
        this.recallCustomSlot('C1');
      } else if (e.key === '2') {
        this.recallCustomSlot('C2');
      } else if (e.key === '3') {
        this.recallCustomSlot('C3');
      }
    });
  }

  async tryEnableLiveCamera() {
    this.showToast('正在啟動實體相機...');
    const ok = await this.camera.startCamera(null, 'environment');
    if (ok) {
      await this.camera.setLens(this.state.lensId);
      await this.camera.syncHardwareExposure(this.state);
      this.showToast('實體相機已就緒');
    } else {
      this.showToast(this.camera.cameraError || '無法開啟相機，維持模擬棚模式');
    }
    this.updateSourceIndicator();
    this.syncLensSwitcher();
  }

  /* ==================== UI Synchronization ==================== */

  syncAllUI() {
    this.syncTopBar();
    this.syncTelemetryValues();
    this.syncLensSwitcher();
    this.syncFilmBadge();
    this.syncLongExposureIndicator();
    this.renderDialPanel();
    this.renderGridOverlay();
    this.els.histogramBox.classList.toggle('hidden', !this.state.showHistogram);
    this.els.horizonLevel.classList.toggle('hidden', !this.state.showLevel);
  }

  syncTopBar() {
    this.els.modeBtn.textContent = this.state.exposureMode;
    const ar = ASPECT_RATIOS.find((a) => a.id === this.state.aspectRatioId) || ASPECT_RATIOS[0];
    let arLabel = ar.label;
    if (this.state.orientation === 'portrait' && ar.id.includes(':') && ar.id !== '1:1' && ar.id !== '65:24') {
      const [a, b] = ar.id.split(':');
      arLabel = `${b}:${a}`;
    }
    this.els.aspectBtn.textContent = arLabel;

    document.querySelectorAll('.slot-pill').forEach((btn) => {
      const id = btn.dataset.slot;
      const isActive = this.state.activeSlot === id;
      btn.classList.toggle('active', isActive);
      btn.textContent = isActive && this.state.slotModified ? `${id}*` : id;
    });
  }

  updateSourceIndicator() {
    this.els.sourceToggleBtn.classList.toggle('live', this.camera.isLiveCamera);
    if (this.camera.isLiveCamera) {
      this.els.sourceLabel.textContent = this.camera.facingMode === 'user' ? 'LIVE 前鏡' : 'LIVE 主鏡';
    } else {
      const scene = DEMO_SCENES.find((s) => s.id === this.state.demoSceneId) || DEMO_SCENES[0];
      this.els.sourceLabel.textContent = `模擬棚 · ${scene.shortName}`;
    }
  }

  syncTelemetryValues() {
    const f = APERTURE_STOPS[this.state.apertureIndex] || 2.0;
    const ss = SHUTTER_STOPS[this.state.shutterIndex] || SHUTTER_STOPS[5];
    const iso = ISO_STOPS[this.state.isoIndex] || ISO_STOPS[3];
    const ev = EV_STOPS[this.state.evIndex] ?? 0;
    const film = getFilmById(this.state.filmId);

    this.els.valAperture.textContent = `f/${f % 1 === 0 ? f.toFixed(0) : f.toFixed(1)}`;
    this.els.valShutter.textContent = ss.label;
    this.els.valIso.textContent = iso.label;
    this.els.valEv.textContent = `${ev > 0 ? '+' : ''}${ev.toFixed(1)}`;

    if (this.state.wbPreset === 'custom') {
      this.els.valWb.textContent = `${this.state.wbKelvin}K`;
    } else {
      const wbp = WB_PRESETS.find((w) => w.id === this.state.wbPreset) || WB_PRESETS[0];
      this.els.valWb.textContent = wbp.label;
    }

    this.els.valFilm.textContent = film.code;
    this.els.tabShutter.classList.toggle('long-armed', Boolean(ss.longExp));
    this.syncLongExposureIndicator();
  }

  syncFilmBadge() {
    const film = getFilmById(this.state.filmId);
    this.els.filmCodeChip.textContent = film.code;
    this.els.filmCodeChip.style.background = film.badgeColor;
    this.els.filmCodeChip.style.color = '#ffffff';
    this.els.filmNameChip.textContent = film.shortName;
  }

  syncLongExposureIndicator() {
    const ss = SHUTTER_STOPS[this.state.shutterIndex];
    const armed = Boolean(ss && ss.longExp);
    const blend = BLEND_MODES.find((b) => b.id === this.state.longExpBlend) || BLEND_MODES[0];

    this.els.longExpPill.classList.toggle('visible', armed);
    if (armed) {
      this.els.longExpPillText.textContent = `慢快門多幀長曝 ${ss.label} · ${blend.label}`;
    }
    this.els.shutterBtn.classList.toggle('long-armed', armed && !this.longExp.active);
  }

  syncLensSwitcher() {
    const preset = LENS_PRESETS.find((l) => l.id === this.state.lensId) || LENS_PRESETS[1];
    document.querySelectorAll('.lens-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lens === this.state.lensId);
    });
    const modeTag = this.camera.lensModeLabel === 'DEMO' ? '' : ` ${this.camera.lensModeLabel}`;
    this.els.lensTechBadge.textContent = `${preset.focalEq}mm${modeTag}`;
  }

  /* ==================== Contextual Precision Dial Rendering ==================== */

  renderDialPanel() {
    const container = this.els.dialPanel;
    container.innerHTML = '';

    if (this.activePanel === 'aperture') {
      const f = APERTURE_STOPS[this.state.apertureIndex];
      const dofNote = f <= 2.0 ? '淺景深奶油散景' : (f <= 4.0 ? '立體背景過渡' : '銳利全景深');
      container.innerHTML = `
        <div class="dial-header">
          <span class="dial-title">光圈值 APERTURE</span>
          <span class="dial-sub">f/${f} · ${dofNote}</span>
        </div>
        <div class="dial-rail" id="dialRail"></div>
      `;
      const rail = container.querySelector('#dialRail');
      APERTURE_STOPS.forEach((stop, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `dial-chip${i === this.state.apertureIndex ? ' active' : ''}`;
        btn.textContent = `f/${stop % 1 === 0 ? stop : stop.toFixed(1)}`;
        btn.addEventListener('click', () => {
          this.state.apertureIndex = i;
          this.persistState(true);
          this.syncTelemetryValues();
          this.syncTopBar();
          this.renderDialPanel();
        });
        rail.appendChild(btn);
      });
      this.scrollActiveChipIntoView(rail);
      return;
    }

    if (this.activePanel === 'shutter') {
      const ss = SHUTTER_STOPS[this.state.shutterIndex];
      container.innerHTML = `
        <div class="dial-header">
          <span class="dial-title">快門速度 SHUTTER ${ss.longExp ? '· 長曝疊加已就緒' : ''}</span>
          <div class="mini-segmented" id="blendSeg"></div>
        </div>
        <div class="dial-rail" id="dialRail"></div>
      `;
      const seg = container.querySelector('#blendSeg');
      BLEND_MODES.forEach((b) => {
        const bBtn = document.createElement('button');
        bBtn.type = 'button';
        bBtn.className = `mini-seg-btn${this.state.longExpBlend === b.id ? ' active' : ''}`;
        bBtn.textContent = b.label;
        bBtn.addEventListener('click', () => {
          this.state.longExpBlend = b.id;
          this.persistState(false);
          this.syncLongExposureIndicator();
          this.renderDialPanel();
          this.showToast(`長曝疊加模式：${b.label}`);
        });
        seg.appendChild(bBtn);
      });

      const rail = container.querySelector('#dialRail');
      SHUTTER_STOPS.forEach((stop, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `dial-chip${stop.longExp ? ' long-stop' : ''}${i === this.state.shutterIndex ? ' active' : ''}`;
        btn.textContent = stop.label;
        btn.addEventListener('click', () => {
          this.state.shutterIndex = i;
          this.persistState(true);
          this.syncTelemetryValues();
          this.syncTopBar();
          this.renderDialPanel();
        });
        rail.appendChild(btn);
      });
      this.scrollActiveChipIntoView(rail);
      return;
    }

    if (this.activePanel === 'iso') {
      const iso = ISO_STOPS[this.state.isoIndex];
      container.innerHTML = `
        <div class="dial-header">
          <span class="dial-title">感光度 ISO SENSITIVITY</span>
          <span class="dial-sub">${iso.value === 0 ? '自動測光調整' : `ISO ${iso.value}${iso.value >= 3200 ? ' · 高感微粒' : ''}`}</span>
        </div>
        <div class="dial-rail" id="dialRail"></div>
      `;
      const rail = container.querySelector('#dialRail');
      ISO_STOPS.forEach((stop, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `dial-chip${i === this.state.isoIndex ? ' active' : ''}`;
        btn.textContent = stop.label;
        btn.addEventListener('click', () => {
          this.state.isoIndex = i;
          this.persistState(true);
          this.syncTelemetryValues();
          this.syncTopBar();
          this.renderDialPanel();
        });
        rail.appendChild(btn);
      });
      this.scrollActiveChipIntoView(rail);
      return;
    }

    if (this.activePanel === 'ev') {
      const ev = EV_STOPS[this.state.evIndex];
      container.innerHTML = `
        <div class="dial-header">
          <span class="dial-title">曝光補償 EXPOSURE COMP.</span>
          <span class="dial-sub">${ev > 0 ? '+' : ''}${ev.toFixed(1)} EV（1/3 級距）</span>
        </div>
        <div class="dial-rail" id="dialRail"></div>
      `;
      const rail = container.querySelector('#dialRail');
      EV_STOPS.forEach((val, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `dial-chip${i === this.state.evIndex ? ' active' : ''}`;
        btn.textContent = `${val > 0 ? '+' : ''}${val.toFixed(1)}`;
        btn.addEventListener('click', () => {
          this.state.evIndex = i;
          this.persistState(true);
          this.syncTelemetryValues();
          this.syncTopBar();
          this.renderDialPanel();
        });
        rail.appendChild(btn);
      });
      this.scrollActiveChipIntoView(rail);
      return;
    }

    if (this.activePanel === 'wb') {
      container.innerHTML = `
        <div class="dial-header">
          <span class="dial-title">白平衡 WHITE BALANCE</span>
          <span class="dial-sub">偏移 R:${this.state.wbShiftR >= 0 ? '+' : ''}${this.state.wbShiftR} / B:${this.state.wbShiftB >= 0 ? '+' : ''}${this.state.wbShiftB}</span>
        </div>
        <div class="dial-rail" id="dialRail"></div>
      `;
      const rail = container.querySelector('#dialRail');
      WB_PRESETS.forEach((wb) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `dial-chip${this.state.wbPreset === wb.id ? ' active' : ''}`;
        btn.textContent = `${wb.name}`;
        btn.addEventListener('click', () => {
          this.state.wbPreset = wb.id;
          if (wb.id !== 'custom') this.state.wbKelvin = wb.kelvin;
          this.persistState(true);
          this.syncTelemetryValues();
          this.syncTopBar();
          this.renderDialPanel();
        });
        rail.appendChild(btn);
      });
      const shiftBtn = document.createElement('button');
      shiftBtn.type = 'button';
      shiftBtn.className = 'dial-chip';
      shiftBtn.textContent = 'R/B 偏移 ↗';
      shiftBtn.addEventListener('click', () => {
        this.renderIqDrawer();
        this.openSheet('iqSheet');
      });
      rail.appendChild(shiftBtn);
      this.scrollActiveChipIntoView(rail);
      return;
    }

    // Default: Fujifilm-style Film Simulation Strip
    const film = getFilmById(this.state.filmId);
    container.innerHTML = `
      <div class="dial-header">
        <span class="dial-title">${film.name}</span>
        <span class="dial-sub" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:56%;">${film.description}</span>
      </div>
      <div class="dial-rail" id="dialRail"></div>
    `;
    const rail = container.querySelector('#dialRail');
    FILM_SIMULATIONS.forEach((sim) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `film-card${sim.id === this.state.filmId ? ' active' : ''}`;
      card.innerHTML = `
        <div class="film-card-top">
          <span class="film-swatch" style="background:${sim.badgeColor}"></span>
          <span class="film-card-code">${sim.code}</span>
        </div>
        <span class="film-card-name">${sim.shortName}</span>
      `;
      card.addEventListener('click', () => {
        this.state.filmId = sim.id;
        this.persistState(true);
        this.syncTelemetryValues();
        this.syncFilmBadge();
        this.syncTopBar();
        this.renderDialPanel();
      });
      rail.appendChild(card);
    });
    this.scrollActiveChipIntoView(rail);
  }

  scrollActiveChipIntoView(rail) {
    requestAnimationFrame(() => {
      const active = rail.querySelector('.active');
      if (active) {
        active.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    });
  }

  /* ==================== Shutter Release, Self-Timer & Long Exposure ==================== */

  handleShutterPress() {
    // If Long Exposure is running, tap shutter again to stop early & keep stacked frames!
    if (this.longExp.active) {
      this.longExp.stopEarly();
      this.showToast('已提前完成長曝疊加');
      return;
    }
    if (this.isTimerRunning) return;

    if (this.state.timerSeconds > 0) {
      this.runSelfTimer(this.state.timerSeconds, () => this.executeCapture());
    } else {
      this.executeCapture();
    }
  }

  runSelfTimer(seconds, onDone) {
    this.isTimerRunning = true;
    let remaining = seconds;
    this.els.timerCountdown.textContent = String(remaining);
    this.els.timerCountdown.classList.add('active');
    this.playBeep(880, 0.06);

    const interval = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(interval);
        this.els.timerCountdown.classList.remove('active');
        this.isTimerRunning = false;
        onDone();
      } else {
        this.els.timerCountdown.textContent = String(remaining);
        this.playBeep(remaining === 1 ? 1180 : 880, 0.06);
      }
    }, 1000);
  }

  async executeCapture() {
    const ss = SHUTTER_STOPS[this.state.shutterIndex] || SHUTTER_STOPS[5];
    this.playShutterSound();

    if (ss.longExp) {
      this.startLongExposureCapture(ss);
      return;
    }

    // Standard single high-res capture
    this.triggerShutterFlash();
    const capture = this.camera.captureHighResPhoto(this.state);
    await this.commitCapturedPhoto(capture, { longExpFrames: 1, actualShutter: ss.label });
  }

  async startLongExposureCapture(shutterStop) {
    const blendObj = BLEND_MODES.find((b) => b.id === this.state.longExpBlend) || BLEND_MODES[0];
    this.els.shutterBtn.classList.add('recording');
    this.els.longExpOverlay.classList.add('active');
    this.setShutterRingProgress(0);

    let wakeLock = null;
    try {
      if ('wakeLock' in navigator) {
        wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch {
      // Ignore if wakeLock is unavailable or denied
    }

    this.longExp.start(this.state, shutterStop.seconds, {
      onProgress: ({ remaining, progress, frames }) => {
        this.els.leTimerText.textContent = `${remaining.toFixed(1)}s`;
        this.els.leMetaText.textContent = `已疊加 ${frames} 幀 · ${blendObj.label}`;
        this.setShutterRingProgress(progress);
      },
      onComplete: async (result) => {
        if (wakeLock) {
          wakeLock.release().catch(() => {});
          wakeLock = null;
        }
        this.els.shutterBtn.classList.remove('recording');
        this.els.longExpOverlay.classList.remove('active');
        this.setShutterRingProgress(0);
        this.triggerShutterFlash();
        this.playShutterSound();

        await this.commitCapturedPhoto(result, {
          longExpFrames: result.frames,
          actualShutter: `${result.actualSeconds}"`
        });
        this.showToast(`長曝完成：${result.frames} 幀疊加（${result.actualSeconds}s）`);
      }
    });
  }

  setShutterRingProgress(progress) {
    const offset = SHUTTER_RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, progress)));
    this.els.shutterProgressArc.style.strokeDashoffset = String(offset);
  }

  async commitCapturedPhoto(capture, { longExpFrames = 1, actualShutter } = {}) {
    const lens = LENS_PRESETS.find((l) => l.id === this.state.lensId) || LENS_PRESETS[1];
    const f = APERTURE_STOPS[this.state.apertureIndex] || 2.0;
    const iso = ISO_STOPS[this.state.isoIndex] || ISO_STOPS[3];
    const film = getFilmById(this.state.filmId);

    const record = {
      id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      dataUrl: capture.dataUrl,
      width: capture.width,
      height: capture.height,
      exif: {
        filmId: film.id,
        filmName: film.shortName,
        aperture: f % 1 === 0 ? String(f) : f.toFixed(1),
        shutter: actualShutter || SHUTTER_STOPS[this.state.shutterIndex].label,
        iso: iso.value || 400,
        focalEq: lens.focalEq,
        lensLabel: lens.label,
        exposureMode: this.state.exposureMode,
        slot: this.state.activeSlot,
        longExpFrames,
        frameNumber: this.photos.length + 1
      }
    };

    await savePhotoToVault(record);
    this.photos.unshift(record);
    this.selectedPhotoId = record.id;
    this.renderGalleryThumbnail();

    if (longExpFrames <= 1) {
      this.showToast(`已儲存 · ${film.shortName} (${lens.focalEq}mm f/${record.exif.aperture})`);
    }
  }

  triggerShutterFlash() {
    this.els.shutterFlash.classList.add('flash');
    requestAnimationFrame(() => {
      setTimeout(() => this.els.shutterFlash.classList.remove('flash'), 45);
    });
  }

  renderGalleryThumbnail() {
    this.els.galleryCountBadge.textContent = String(this.photos.length);
    if (this.photos.length > 0) {
      this.els.galleryThumbImg.src = this.photos[0].dataUrl;
      this.els.galleryThumbImg.style.display = 'block';
      this.els.galleryThumbPlaceholder.style.display = 'none';
    } else {
      this.els.galleryThumbImg.style.display = 'none';
      this.els.galleryThumbPlaceholder.style.display = 'flex';
    }
  }

  /* ==================== IQ Recipe & C1–C3 Custom Banks ==================== */

  renderIqDrawer() {
    const recipe = this.state.recipe;
    const controls = [
      { key: 'grain', label: '底片顆粒 Grain', min: 0, max: 2, step: 1, fmt: (v) => ['關閉', '弱', '強'][v] },
      { key: 'colorChrome', label: '色彩克羅姆 Chrome', min: 0, max: 2, step: 1, fmt: (v) => ['關閉', '弱', '強'][v] },
      { key: 'color', label: '色彩濃度 Color', min: -4, max: 4, step: 1, fmt: (v) => (v > 0 ? `+${v}` : `${v}`) },
      { key: 'clarity', label: '清晰度 Clarity', min: -4, max: 4, step: 1, fmt: (v) => (v > 0 ? `+${v}` : `${v}`) },
      { key: 'highlight', label: '高光色調 Highlight', min: -2, max: 4, step: 1, fmt: (v) => (v > 0 ? `+${v}` : `${v}`) },
      { key: 'shadow', label: '陰影色調 Shadow', min: -2, max: 4, step: 1, fmt: (v) => (v > 0 ? `+${v}` : `${v}`) }
    ];

    this.els.recipeSliders.innerHTML = '';
    controls.forEach((ctrl) => {
      const val = recipe[ctrl.key] ?? 0;
      const item = document.createElement('div');
      item.className = 'slider-item';
      item.innerHTML = `
        <div class="slider-row-top">
          <span>${ctrl.label}</span>
          <span class="slider-val">${ctrl.fmt(val)}</span>
        </div>
        <input type="range" min="${ctrl.min}" max="${ctrl.max}" step="${ctrl.step}" value="${val}" />
      `;
      const input = item.querySelector('input');
      const valEl = item.querySelector('.slider-val');
      input.addEventListener('input', (e) => {
        const next = Number(e.target.value);
        this.state.recipe[ctrl.key] = next;
        valEl.textContent = ctrl.fmt(next);
        this.persistState(true);
        this.syncTopBar();
      });
      this.els.recipeSliders.appendChild(item);
    });

    this.syncWbPadUI();
    this.renderCustomSlotsList();
  }

  initWbShiftPad() {
    const pad = this.els.wbShiftPad;
    const updateFromPointer = (clientX, clientY) => {
      const rect = pad.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      this.state.wbShiftR = Math.round((nx - 0.5) * 18); // -9..+9
      this.state.wbShiftB = Math.round((ny - 0.5) * 18); // -9..+9
      this.persistState(true);
      this.syncWbPadUI();
      if (this.activePanel === 'wb') this.renderDialPanel();
    };

    let dragging = false;
    pad.addEventListener('pointerdown', (e) => {
      dragging = true;
      pad.setPointerCapture(e.pointerId);
      updateFromPointer(e.clientX, e.clientY);
    });
    pad.addEventListener('pointermove', (e) => {
      if (dragging) updateFromPointer(e.clientX, e.clientY);
    });
    pad.addEventListener('pointerup', () => {
      dragging = false;
    });
  }

  syncWbPadUI() {
    const pctX = ((this.state.wbShiftR + 9) / 18) * 100;
    const pctY = ((this.state.wbShiftB + 9) / 18) * 100;
    this.els.wbShiftDot.style.left = `${pctX}%`;
    this.els.wbShiftDot.style.top = `${pctY}%`;
    const rStr = `${this.state.wbShiftR >= 0 ? '+' : ''}${this.state.wbShiftR}`;
    const bStr = `${this.state.wbShiftB >= 0 ? '+' : ''}${this.state.wbShiftB}`;
    this.els.wbShiftReadout.textContent = `R: ${rStr} · B: ${bStr}`;
    this.els.wbKelvinRange.value = String(this.state.wbKelvin);
    this.els.wbKelvinVal.textContent = `${this.state.wbKelvin}K`;
  }

  renderCustomSlotsList() {
    this.els.customSlotsList.innerHTML = '';
    ['C1', 'C2', 'C3'].forEach((slotId) => {
      const slot = this.customSlots[slotId];
      const film = getFilmById(slot.filmId);
      const ss = SHUTTER_STOPS[slot.shutterIndex] || SHUTTER_STOPS[5];
      const f = APERTURE_STOPS[slot.apertureIndex] || 2.0;

      const card = document.createElement('div');
      card.className = `slot-card${this.state.activeSlot === slotId ? ' active' : ''}`;
      card.innerHTML = `
        <div class="slot-card-head">
          <span class="slot-id-tag">${slotId}</span>
          <input type="text" class="slot-name-input" value="${slot.name}" maxlength="20" aria-label="${slotId} 配方名稱" />
        </div>
        <div class="slot-meta">${film.shortName} · ${slot.exposureMode} · f/${f} · ${ss.label} · WB(${slot.wbShiftR >= 0 ? '+' : ''}${slot.wbShiftR},${slot.wbShiftB >= 0 ? '+' : ''}${slot.wbShiftB})</div>
        <div class="slot-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="recall" style="flex:1;">載入此配方</button>
          <button type="button" class="btn btn-primary btn-sm" data-action="save" style="flex:1;">覆寫儲存目前參數</button>
        </div>
      `;

      const nameInput = card.querySelector('.slot-name-input');
      nameInput.addEventListener('change', () => {
        this.customSlots[slotId].name = nameInput.value.trim() || `${slotId} 配方`;
        saveCustomSlots(this.customSlots);
      });

      card.querySelector('[data-action="recall"]').addEventListener('click', () => {
        this.recallCustomSlot(slotId);
        this.renderIqDrawer();
      });

      card.querySelector('[data-action="save"]').addEventListener('click', () => {
        const title = nameInput.value.trim() || `${slotId} 自訂配方`;
        this.customSlots[slotId] = extractSlotPayload(this.state, title);
        saveCustomSlots(this.customSlots);
        this.state.activeSlot = slotId;
        this.state.slotModified = false;
        this.persistState(false);
        this.syncTopBar();
        this.renderCustomSlotsList();
        this.showToast(`已將目前參數儲存至 ${slotId}（${title}）`);
      });

      this.els.customSlotsList.appendChild(card);
    });
  }

  recallCustomSlot(slotId) {
    const slot = this.customSlots[slotId];
    if (!slot) return;
    this.state.filmId = slot.filmId;
    this.state.wbPreset = slot.wbPreset;
    this.state.wbKelvin = slot.wbKelvin;
    this.state.wbShiftR = slot.wbShiftR;
    this.state.wbShiftB = slot.wbShiftB;
    this.state.recipe = { ...slot.recipe };
    this.state.exposureMode = slot.exposureMode;
    this.state.apertureIndex = slot.apertureIndex;
    this.state.shutterIndex = slot.shutterIndex;
    this.state.isoIndex = slot.isoIndex;
    this.state.evIndex = slot.evIndex;
    this.state.activeSlot = slotId;
    this.state.slotModified = false;

    this.persistState(false);
    this.syncAllUI();
    this.showToast(`已載入 ${slotId}：${slot.name}`);
  }

  /* ==================== Tools Drawer & Overlays ==================== */

  renderToolsDrawer() {
    // Demo scene selector
    this.els.sceneSelectorGrid.innerHTML = '';
    DEMO_SCENES.forEach((scene) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `tool-tile${!this.camera.isLiveCamera && this.state.demoSceneId === scene.id ? ' active' : ''}`;
      tile.innerHTML = `<span>模擬場景</span><span class="tool-tile-val">${scene.shortName}</span>`;
      tile.addEventListener('click', () => {
        if (this.camera.isLiveCamera) this.camera.stopCamera();
        this.state.demoSceneId = scene.id;
        this.persistState(false);
        this.updateSourceIndicator();
        this.renderToolsDrawer();
        this.showToast(`${scene.name}：${scene.hint}`);
      });
      this.els.sceneSelectorGrid.appendChild(tile);
    });

    // Helper toggles
    const gridObj = GRID_MODES.find((g) => g.id === this.state.gridMode) || GRID_MODES[0];
    const tools = [
      {
        label: '畫幅方向',
        val: this.state.orientation === 'portrait' ? '直幅直拍' : '橫幅橫拍',
        active: this.state.orientation === 'portrait',
        onClick: () => {
          this.state.orientation = this.state.orientation === 'portrait' ? 'landscape' : 'portrait';
          this.persistState(false);
          this.syncTopBar();
          this.renderToolsDrawer();
          this.showToast(this.state.orientation === 'portrait' ? '切換為直幅拍攝（2:3 / 3:4）' : '切換為橫幅拍攝（3:2 / 4:3）');
        }
      },
      {
        label: '構圖輔助線',
        val: gridObj.label,
        active: this.state.gridMode !== 'off',
        onClick: () => {
          const idx = GRID_MODES.findIndex((g) => g.id === this.state.gridMode);
          this.state.gridMode = GRID_MODES[(idx + 1) % GRID_MODES.length].id;
          this.persistState(false);
          this.renderGridOverlay();
          this.renderToolsDrawer();
        }
      },
      {
        label: '即時直方圖',
        val: this.state.showHistogram ? '開啟' : '關閉',
        active: this.state.showHistogram,
        onClick: () => {
          this.state.showHistogram = !this.state.showHistogram;
          this.persistState(false);
          this.els.histogramBox.classList.toggle('hidden', !this.state.showHistogram);
          this.renderToolsDrawer();
        }
      },
      {
        label: '電子水平儀',
        val: this.state.showLevel ? '開啟' : '關閉',
        active: this.state.showLevel,
        onClick: async () => {
          this.state.showLevel = !this.state.showLevel;
          if (
            this.state.showLevel &&
            typeof DeviceOrientationEvent !== 'undefined' &&
            typeof DeviceOrientationEvent.requestPermission === 'function'
          ) {
            try {
              await DeviceOrientationEvent.requestPermission();
            } catch {
              // Ignore permission denial
            }
          }
          this.persistState(false);
          this.els.horizonLevel.classList.toggle('hidden', !this.state.showLevel);
          this.renderToolsDrawer();
        }
      },
      {
        label: '倒數自拍',
        val: this.state.timerSeconds === 0 ? '關閉' : `${this.state.timerSeconds} 秒`,
        active: this.state.timerSeconds > 0,
        onClick: () => {
          const opts = [0, 2, 10];
          this.state.timerSeconds = opts[(opts.indexOf(this.state.timerSeconds) + 1) % opts.length];
          this.persistState(false);
          this.renderToolsDrawer();
        }
      },
      {
        label: '補光燈 Torch',
        val: this.camera.torchOn ? '開啟' : '關閉',
        active: this.camera.torchOn,
        onClick: async () => {
          if (!this.camera.isLiveCamera) {
            this.showToast('請先啟動實體手機相機');
            return;
          }
          const on = await this.camera.toggleTorch();
          this.renderToolsDrawer();
          this.showToast(on ? '補光燈已開啟' : '此裝置不支援或已關閉補光燈');
        }
      }
    ];

    this.els.helperToolsGrid.innerHTML = '';
    tools.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tool-tile${t.active ? ' active' : ''}`;
      btn.innerHTML = `<span>${t.label}</span><span class="tool-tile-val">${t.val}</span>`;
      btn.addEventListener('click', t.onClick);
      this.els.helperToolsGrid.appendChild(btn);
    });
  }

  renderGridOverlay() {
    const svg = this.els.vfGridSvg;
    const mode = this.state.gridMode;
    if (mode === 'off') {
      svg.innerHTML = '';
      return;
    }
    const stroke = 'rgba(255,255,255,0.22)';
    if (mode === 'thirds') {
      svg.innerHTML = `
        <line x1="100" y1="0" x2="100" y2="200" stroke="${stroke}" stroke-width="0.7" />
        <line x1="200" y1="0" x2="200" y2="200" stroke="${stroke}" stroke-width="0.7" />
        <line x1="0" y1="66.6" x2="300" y2="66.6" stroke="${stroke}" stroke-width="0.7" />
        <line x1="0" y1="133.3" x2="300" y2="133.3" stroke="${stroke}" stroke-width="0.7" />
      `;
    } else if (mode === 'golden') {
      svg.innerHTML = `
        <line x1="114.6" y1="0" x2="114.6" y2="200" stroke="${stroke}" stroke-width="0.7" />
        <line x1="185.4" y1="0" x2="185.4" y2="200" stroke="${stroke}" stroke-width="0.7" />
        <line x1="0" y1="76.4" x2="300" y2="76.4" stroke="${stroke}" stroke-width="0.7" />
        <line x1="0" y1="123.6" x2="300" y2="123.6" stroke="${stroke}" stroke-width="0.7" />
      `;
    } else {
      svg.innerHTML = `
        <line x1="150" y1="86" x2="150" y2="114" stroke="rgba(255,255,255,0.45)" stroke-width="1" />
        <line x1="136" y1="100" x2="164" y2="100" stroke="rgba(255,255,255,0.45)" stroke-width="1" />
      `;
    }
  }

  triggerAfReticle(x, y) {
    const r = this.els.afReticle;
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    r.classList.remove('locked');
    r.classList.add('active');
    this.els.afReticleTag.textContent = 'AF';

    clearTimeout(this.afTimer);
    setTimeout(() => {
      r.classList.add('locked');
      this.els.afReticleTag.textContent = 'AF-S LOCK';
      this.playBeep(1420, 0.035);
    }, 180);

    this.afTimer = setTimeout(() => {
      r.classList.remove('active', 'locked');
    }, 1500);
  }

  initOrientationSensor() {
    window.addEventListener('deviceorientation', (e) => {
      if (typeof e.gamma === 'number') {
        this.deviceTiltDeg = Math.max(-25, Math.min(25, e.gamma));
        this.updateHorizonUI();
      }
    });
    this.updateHorizonUI();
  }

  updateHorizonUI() {
    const tilt = this.deviceTiltDeg;
    this.els.horizonBar.style.transform = `rotate(${-tilt}deg)`;
    this.els.horizonLevel.classList.toggle('level', Math.abs(tilt) <= 1.0);
  }

  /* ==================== Gallery & White-Border EXIF Frame Studio ==================== */

  openGalleryStudio() {
    this.els.galleryStudio.classList.add('open');
    this.els.exifModelInput.value = this.state.exifFrame.cameraModel || 'KROMA X-PRO';
    this.els.exifSubtitleInput.value = this.state.exifFrame.subtitle || '';
    this.renderFrameStyleSelector();
    this.renderFrameOptionChips();
    this.renderGalleryFilmstrip();
    this.renderExifStudioPreview();
  }

  renderFrameStyleSelector() {
    this.els.frameStyleGrid.innerHTML = '';
    FRAME_STYLES.forEach((st) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `frame-style-btn${this.state.exifFrame.style === st.id ? ' active' : ''}`;
      btn.textContent = st.name;
      btn.addEventListener('click', () => {
        this.state.exifFrame.style = st.id;
        this.persistState(false);
        this.renderFrameStyleSelector();
        this.renderExifStudioPreview();
      });
      this.els.frameStyleGrid.appendChild(btn);
    });
  }

  renderFrameOptionChips() {
    const opts = [
      { key: 'showFilmBadge', label: '底片模擬徽章' },
      { key: 'showExifLine', label: '光圈/快門/ISO 參數' },
      { key: 'showDate', label: '拍攝時間戳記' },
      { key: 'roundedPhoto', label: '相片微圓角' }
    ];
    this.els.frameOptionChips.innerHTML = '';
    opts.forEach((o) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `toggle-chip${this.state.exifFrame[o.key] ? ' active' : ''}`;
      chip.textContent = o.label;
      chip.addEventListener('click', () => {
        this.state.exifFrame[o.key] = !this.state.exifFrame[o.key];
        this.persistState(false);
        this.renderFrameOptionChips();
        this.renderExifStudioPreview();
      });
      this.els.frameOptionChips.appendChild(chip);
    });
  }

  renderGalleryFilmstrip() {
    this.els.galleryFilmstrip.innerHTML = '';
    if (this.photos.length === 0) return;

    if (!this.photos.some((p) => p.id === this.selectedPhotoId)) {
      this.selectedPhotoId = this.photos[0].id;
    }

    this.photos.forEach((photo) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filmstrip-thumb${photo.id === this.selectedPhotoId ? ' active' : ''}`;
      btn.innerHTML = `<img src="${photo.dataUrl}" alt="作品縮圖" />`;
      btn.addEventListener('click', () => {
        this.selectedPhotoId = photo.id;
        this.renderGalleryFilmstrip();
        this.renderExifStudioPreview();
      });
      this.els.galleryFilmstrip.appendChild(btn);
    });
  }

  getSelectedPhoto() {
    return this.photos.find((p) => p.id === this.selectedPhotoId) || this.photos[0] || null;
  }

  async renderExifStudioPreview() {
    const photo = this.getSelectedPhoto();
    if (!photo) {
      this.els.framePreviewCanvas.style.display = 'none';
      this.els.studioEmptyState.style.display = 'block';
      return;
    }
    this.els.studioEmptyState.style.display = 'none';
    this.els.framePreviewCanvas.style.display = 'block';

    const composed = await composeExifFrameCanvas(photo, this.state.exifFrame);
    this.els.framePreviewCanvas.width = composed.width;
    this.els.framePreviewCanvas.height = composed.height;
    const ctx = this.els.framePreviewCanvas.getContext('2d');
    ctx.drawImage(composed, 0, 0);
  }

  async handleExport(format, share) {
    const photo = this.getSelectedPhoto();
    if (!photo) {
      this.showToast('尚無可匯出的相片');
      return;
    }
    const res = await exportFramedPhoto(photo, this.state.exifFrame, { format, share });
    if (res.shared) {
      this.showToast('已開啟系統分享面板');
    } else if (res.downloaded) {
      this.showToast(`已匯出：${res.filename}`);
    }
  }

  async handleDeleteSelectedPhoto() {
    const photo = this.getSelectedPhoto();
    if (!photo) return;
    await deletePhotoFromVault(photo.id);
    this.photos = this.photos.filter((p) => p.id !== photo.id);
    this.selectedPhotoId = this.photos[0]?.id || null;
    this.renderGalleryThumbnail();
    this.renderGalleryFilmstrip();
    this.renderExifStudioPreview();
    this.showToast('已刪除作品');
  }

  /* ==================== PWA Installation & Service Worker ==================== */

  initPWA() {
    if ('serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (isStandalone) {
      this.els.pwaStatusText.textContent = '目前已處於全螢幕 PWA 獨立模式運行，所有設定與作品皆自動本機記憶。';
      this.els.pwaInstallBtn.textContent = '已安裝為全螢幕 PWA';
      this.els.pwaInstallBtn.disabled = true;
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      this.els.pwaStatusText.textContent = '偵測到您的裝置支援原生 PWA 安裝，點擊下方按鈕即可加入主畫面全螢幕啟動。';
    });

    this.els.pwaInstallBtn.addEventListener('click', async () => {
      if (this.deferredInstallPrompt) {
        this.deferredInstallPrompt.prompt();
        const choice = await this.deferredInstallPrompt.userChoice;
        this.deferredInstallPrompt = null;
        if (choice.outcome === 'accepted') {
          this.showToast('KROMA X 已安裝至主畫面！');
        }
        return;
      }
      if (isIOS) {
        this.showToast('iOS 安裝方式：點擊 Safari 底部「分享」→「加入主畫面」');
      } else {
        this.showToast('請使用瀏覽器選單中的「安裝應用程式 / 加入主畫面」');
      }
    });
  }

  /* ==================== Mechanical Shutter & AF Audio ==================== */

  playShutterSound() {
    if (!this.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      // Crisp mechanical leaf-shutter click (short filtered noise impulse)
      const bufferSize = Math.floor(ctx.sampleRate * 0.045);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1850;
      filter.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
    } catch {
      // Ignore audio autoplay block
    }
  }

  playBeep(freq = 1200, duration = 0.04) {
    if (!this.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      const ctx = this.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Ignore
    }
  }

  openSheet(id) {
    this.els[id].classList.add('open');
  }

  closeSheet(id) {
    this.els[id].classList.remove('open');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.kromaApp = new KromaCameraApp();
});
