/**
 * GudoLens Main Application Controller
 * Ties together real iOS/Mobile Camera, Gyroscope Leveler, Hybrid AI Vision Engine,
 * AR Overlay Renderer, Film Filters, Post-Shot Review + Smart Crop, and iOS Share/Save.
 */

import { COMPOSITION_GUIDES, GUIDE_CATEGORIES, getGuideById } from './guides.js';
import { FILM_FILTERS, buildCanvasFilterString, getFilterById } from './filters.js';
import { VisionCompositionEngine } from './vision-engine.js';
import { renderArOverlay, renderGuideMiniSvg, renderPosePlanPreviewUrl } from './overlay-renderer.js';
import { buildScenePosePlan } from './pose-advisor.js';
import { DemoScenePlayer } from './demo-scene.js';

const STORAGE_KEYS = {
  stats: 'gudolens_stats_v1',
  geminiKey: 'gudolens_gemini_key',
  opacity: 'gudolens_ar_opacity',
};

const RATIOS = [
  { id: '4-3', label: '4:3', css: 'ratio-4-3', wRatio: 3, hRatio: 4 },
  { id: '16-9', label: 'Full', css: 'ratio-16-9', wRatio: 9, hRatio: 16 },
  { id: '1-1', label: '1:1', css: 'ratio-1-1', wRatio: 1, hRatio: 1 },
];

class GudoLensApp {
  constructor() {
    this.el = {
      shell: document.getElementById('appShell'),
      stage: document.getElementById('viewfinderStage'),
      video: document.getElementById('cameraVideo'),
      demoCanvas: document.getElementById('demoCanvas'),
      arCanvas: document.getElementById('arCanvas'),
      shutterFlash: document.getElementById('shutterFlash'),
      countdown: document.getElementById('countdownBadge'),
      scoreRing: document.getElementById('scoreRing'),
      sceneTag: document.getElementById('sceneTag'),
      aiStatusSub: document.getElementById('aiStatusSub'),
      coachPill: document.getElementById('coachPill'),
      quickActionBtn: document.getElementById('quickActionBtn'),
      poseDock: document.getElementById('poseDock'),
      poseChips: document.getElementById('poseChips'),
      poseTip: document.getElementById('poseTip'),
      evSlider: document.getElementById('evSlider'),
      evVal: document.getElementById('evVal'),
      gyroBtn: document.getElementById('gyroBtn'),
      ratioBtn: document.getElementById('ratioBtn'),
      timerBtn: document.getElementById('timerBtn'),
      settingsBtn: document.getElementById('settingsBtn'),
      zoomBar: document.getElementById('zoomBar'),
      guideStrip: document.getElementById('guideStrip'),
      shutterBtn: document.getElementById('shutterBtn'),
      galleryBtn: document.getElementById('galleryBtn'),
      filterBtn: document.getElementById('filterBtn'),
      flipBtn: document.getElementById('flipBtn'),
      uploadPhotoInput: document.getElementById('uploadPhotoInput'),
      demoSceneName: document.getElementById('demoSceneName'),
      nextDemoBtn: document.getElementById('nextDemoBtn'),
      retryCamBtn: document.getElementById('retryCamBtn'),
      // Sheets
      catalogSheet: document.getElementById('catalogSheet'),
      catalogTabs: document.getElementById('catalogTabs'),
      catalogGrid: document.getElementById('catalogGrid'),
      filterSheet: document.getElementById('filterSheet'),
      filterGrid: document.getElementById('filterGrid'),
      reviewSheet: document.getElementById('reviewSheet'),
      reviewImage: document.getElementById('reviewImage'),
      viewOrigBtn: document.getElementById('viewOrigBtn'),
      viewPoseBtn: document.getElementById('viewPoseBtn'),
      viewCropBtn: document.getElementById('viewCropBtn'),
      posePlanPanel: document.getElementById('posePlanPanel'),
      poseSceneryBadge: document.getElementById('poseSceneryBadge'),
      poseSceneryReason: document.getElementById('poseSceneryReason'),
      reviewPoseChips: document.getElementById('reviewPoseChips'),
      posePlanDetails: document.getElementById('posePlanDetails'),
      applyPoseToCamBtn: document.getElementById('applyPoseToCamBtn'),
      reviewTierBadge: document.getElementById('reviewTierBadge'),
      reviewVerdict: document.getElementById('reviewVerdict'),
      reviewCropNote: document.getElementById('reviewCropNote'),
      reviewScoreBig: document.getElementById('reviewScoreBig'),
      reviewMetrics: document.getElementById('reviewMetrics'),
      reviewFeedback: document.getElementById('reviewFeedback'),
      savePhotoBtn: document.getElementById('savePhotoBtn'),
      geminiCritiqueBtn: document.getElementById('geminiCritiqueBtn'),
      gallerySheet: document.getElementById('gallerySheet'),
      galleryGrid: document.getElementById('galleryGrid'),
      galleryEmpty: document.getElementById('galleryEmpty'),
      settingsSheet: document.getElementById('settingsSheet'),
      settingsTier: document.getElementById('settingsTier'),
      settingsStats: document.getElementById('settingsStats'),
      opacitySlider: document.getElementById('opacitySlider'),
      opacityLabel: document.getElementById('opacityLabel'),
      geminiKeyInput: document.getElementById('geminiKeyInput'),
      saveSettingsBtn: document.getElementById('saveSettingsBtn'),
      toggleDemoModeBtn: document.getElementById('toggleDemoModeBtn'),
    };

    this.engine = new VisionCompositionEngine();
    this.demoPlayer = new DemoScenePlayer(this.el.demoCanvas);

    this.state = {
      demoMode: false,
      facingMode: 'environment',
      stream: null,
      videoTrack: null,
      nativeZoomRange: null,
      zoom: 1.0,
      ev: 0.0,
      ratioIdx: 0,
      timerSec: 0,
      guideId: 'auto',
      scoutMode: true,
      poseIdx: 0,
      lastPoseKey: '',
      catalogCategory: 'all',
      filterId: 'original',
      arOpacity: Number(localStorage.getItem(STORAGE_KEYS.opacity) || 92) / 100,
      gyro: { active: false, rollDeg: 0, beta: 0, gamma: 0 },
      focusPoint: null,
      lastTelemetry: null,
      lastAnalyzeAt: 0,
      wasPerfect: false,
      sessionPhotos: [],
      activeReview: null,
      reviewMode: 'orig',
    };

    this.stats = this._loadStats();
    this._bindEvents();
    this._renderGuideStrip();
    this._renderCatalog();
    this._renderFilters();
    this._initSettingsUi();
    this._registerSw();

    // Start camera immediately; defer heavy TFJS/COCO-SSD neural model load by 800ms so first paint is instant
    this.startCamera();
    setTimeout(() => {
      this.engine.loadNeuralModel((status, label) => {
        this.el.aiStatusSub.textContent = label;
      });
    }, 800);

    requestAnimationFrame((t) => this._loop(t));
  }

  _registerSw() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  _loadStats() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.stats) || '{}');
      return {
        shots: Number(raw.shots) || 0,
        totalScore: Number(raw.totalScore) || 0,
      };
    } catch {
      return { shots: 0, totalScore: 0 };
    }
  }

  _recordShotScore(score) {
    this.stats.shots += 1;
    this.stats.totalScore += score;
    try {
      localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(this.stats));
    } catch {}
  }

  _getTierInfo() {
    const avg = this.stats.shots ? Math.round(this.stats.totalScore / this.stats.shots) : 0;
    let tier = 'Tập sự';
    if (this.stats.shots >= 15 && avg >= 86) tier = 'Bậc thầy GudoLens';
    else if (this.stats.shots >= 8 && avg >= 82) tier = 'Nghệ sĩ khung hình';
    else if (this.stats.shots >= 3 && avg >= 76) tier = 'Tay máy cứng';
    else if (this.stats.shots >= 1) tier = 'Khá';
    return { tier, avg, shots: this.stats.shots };
  }

  async startCamera() {
    this._stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this._enterDemoMode('Không có camera — đang chạy Mô phỏng');
      return;
    }

    try {
      if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
        const devs = await navigator.mediaDevices.enumerateDevices();
        const hasCam = devs.some((d) => d.kind === 'videoinput');
        if (!hasCam) {
          this._enterDemoMode('Chế độ Mô phỏng: ' + this.demoPlayer.getCurrentSceneLabel());
          return;
        }
      }

      const constraints = {
        audio: false,
        video: {
          facingMode: { ideal: this.state.facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1440 },
        },
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.state.stream = stream;
      this.state.videoTrack = stream.getVideoTracks()[0] || null;
      this.el.video.srcObject = stream;
      await this.el.video.play();

      // Detect native optical/digital zoom support
      this.state.nativeZoomRange = null;
      if (this.state.videoTrack && typeof this.state.videoTrack.getCapabilities === 'function') {
        const caps = this.state.videoTrack.getCapabilities();
        if (caps && caps.zoom) {
          this.state.nativeZoomRange = { min: caps.zoom.min, max: caps.zoom.max };
        }
      }

      this.state.demoMode = false;
      this.el.shell.classList.remove('demo-mode');
      this._applyZoom(this.state.zoom);
      this._applyVisualFilter();
    } catch {
      this._enterDemoMode('Chế độ Mô phỏng: ' + this.demoPlayer.getCurrentSceneLabel());
    }
  }

  _stopCamera() {
    if (this.state.stream) {
      this.state.stream.getTracks().forEach((t) => t.stop());
      this.state.stream = null;
      this.state.videoTrack = null;
    }
  }

  _enterDemoMode(label) {
    this.state.demoMode = true;
    this.el.shell.classList.add('demo-mode');
    this.el.demoSceneName.textContent = label;
    this._applyVisualFilter();
    this.demoPlayer.render(performance.now(), this.state.zoom);
    this.state.lastAnalyzeAt = 0;
    this.engine.lastCoachAt = 0;
  }

  async _enableGyro() {
    if (this.state.gyro.active) {
      this.state.gyro.active = false;
      this.el.gyroBtn.classList.remove('active');
      this.el.gyroBtn.textContent = '0°';
      return;
    }
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const perm = await DeviceOrientationEvent.requestPermission();
        if (perm !== 'granted') {
          this._toast('Chưa cấp quyền cảm biến nghiêng');
          return;
        }
      }
      window.addEventListener('deviceorientation', this._onDeviceOrientation, true);
      this.state.gyro.active = true;
      this.el.gyroBtn.classList.add('active');
      this._toast('Đã bật thước cân bằng ngang 0°');
    } catch {
      // Desktop fallback: activate simulated level indicator
      this.state.gyro.active = true;
      this.el.gyroBtn.classList.add('active');
    }
  }

  _onDeviceOrientation = (ev) => {
    if (!this.state.gyro.active) return;
    const beta = typeof ev.beta === 'number' ? ev.beta : 0;
    const gamma = typeof ev.gamma === 'number' ? ev.gamma : 0;
    // In portrait upright holding, gamma is roll left/right (-90..90)
    const roll = Math.max(-45, Math.min(45, gamma));
    this.state.gyro.rollDeg = roll;
    this.state.gyro.beta = beta;
    this.state.gyro.gamma = gamma;
    this.el.gyroBtn.textContent = `${roll >= 0 ? '+' : ''}${roll.toFixed(0)}°`;
  };

  _applyZoom(z) {
    this.state.zoom = z;
    this.el.zoomBar.querySelectorAll('.zoom-chip').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.zoom) === z);
    });

    if (!this.state.demoMode && this.state.videoTrack && this.state.nativeZoomRange) {
      const clamped = Math.max(this.state.nativeZoomRange.min, Math.min(this.state.nativeZoomRange.max, z));
      this.state.videoTrack.applyConstraints({ advanced: [{ zoom: clamped }] }).catch(() => {});
      const extraCss = z > this.state.nativeZoomRange.max ? z / this.state.nativeZoomRange.max : 1;
      this.el.video.style.transform = this._videoTransform(extraCss);
    } else {
      const cssScale = z < 1 ? 1 : z;
      this.el.video.style.transform = this._videoTransform(cssScale);
    }
  }

  _videoTransform(scale) {
    const mirror = this.state.facingMode === 'user' ? 'scaleX(-1) ' : '';
    return `${mirror}scale(${scale.toFixed(2)})`;
  }

  _applyVisualFilter() {
    const css = buildCanvasFilterString(this.state.filterId, this.state.ev);
    this.el.video.style.filter = css;
    this.el.demoCanvas.style.filter = css;
    this.el.filterBtn.classList.toggle('active', this.state.filterId !== 'original');
  }

  _bindEvents() {
    // Top HUD
    this.el.gyroBtn.addEventListener('click', () => this._enableGyro());
    this.el.ratioBtn.addEventListener('click', () => {
      this.state.ratioIdx = (this.state.ratioIdx + 1) % RATIOS.length;
      const r = RATIOS[this.state.ratioIdx];
      this.el.ratioBtn.textContent = r.label;
      this.el.stage.classList.remove('ratio-4-3', 'ratio-16-9', 'ratio-1-1');
      this.el.stage.classList.add(r.css);
    });
    this.el.timerBtn.addEventListener('click', () => {
      this.state.timerSec = this.state.timerSec === 0 ? 3 : 0;
      this.el.timerBtn.textContent = `${this.state.timerSec}s`;
      this.el.timerBtn.classList.toggle('active', this.state.timerSec > 0);
    });
    this.el.settingsBtn.addEventListener('click', () => {
      this._refreshSettingsStats();
      this._openSheet('settingsSheet');
    });
    document.getElementById('scorePillBtn').addEventListener('click', () => this._openSheet('catalogSheet'));

    // Viewfinder tap-to-focus
    this.el.stage.addEventListener('click', (ev) => {
      if (ev.target.closest('button') || ev.target.closest('input')) return;
      const rect = this.el.stage.getBoundingClientRect();
      this.state.focusPoint = {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
        at: performance.now(),
      };
    });

    // EV slider
    this.el.evSlider.addEventListener('input', () => {
      this.state.ev = Number(this.el.evSlider.value);
      this.el.evVal.textContent = `${this.state.ev > 0 ? '+' : ''}${this.state.ev.toFixed(1)}`;
      this._applyVisualFilter();
    });

    // Zoom chips
    this.el.zoomBar.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.zoom-chip');
      if (!btn) return;
      this._applyZoom(Number(btn.dataset.zoom));
    });

    // Quick AI 1-tap action chip
    this.el.quickActionBtn.addEventListener('click', () => {
      const act = this.state.lastTelemetry?.quickAction;
      if (!act) return;
      if (act.type === 'zoom') {
        this._applyZoom(act.value);
        this._toast(`Đã áp Zoom ${act.value}x`);
      } else if (act.type === 'ev') {
        this._setEv(act.value);
        this._toast(`Đã chỉnh phơi sáng EV ${act.value}`);
      } else if (act.type === 'recipe') {
        if (typeof act.zoom === 'number') this._applyZoom(act.zoom);
        if (typeof act.ev === 'number') this._setEv(act.ev);
        this._toast(`Đã áp thông số ${act.zoom}x · EV ${act.ev > 0 ? '+' : ''}${act.ev}`);
      }
    });

    // Demo scene controls
    this.el.nextDemoBtn.addEventListener('click', () => {
      const sc = this.demoPlayer.nextScene();
      this.el.demoSceneName.textContent = `Chế độ Mô phỏng: ${sc.label}`;
      this.demoPlayer.render(performance.now(), this.state.zoom);
      this.state.lastAnalyzeAt = 0;
      this.state.lastPoseKey = '';
      this.engine.lastCoachAt = 0;
    });
    this.el.retryCamBtn.addEventListener('click', () => this.startCamera());

    // Bottom buttons
    this.el.shutterBtn.addEventListener('click', () => this._handleShutterClick());
    this.el.filterBtn.addEventListener('click', () => this._openSheet('filterSheet'));
    this.el.galleryBtn.addEventListener('click', () => {
      this._renderGallery();
      this._openSheet('gallerySheet');
    });
    this.el.flipBtn.addEventListener('click', () => {
      this.state.facingMode = this.state.facingMode === 'environment' ? 'user' : 'environment';
      if (!this.state.demoMode) this.startCamera();
    });

    // Upload existing photo from iPhone to analyze & Smart-Crop
    this.el.uploadPhotoInput.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => this._analyzeUploadedImage(img);
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
      ev.target.value = '';
    });

    // Review modal controls
    this.el.viewOrigBtn.addEventListener('click', () => this._setReviewMode('orig'));
    this.el.viewPoseBtn.addEventListener('click', () => this._setReviewMode('pose'));
    this.el.viewCropBtn.addEventListener('click', () => this._setReviewMode('crop'));
    this.el.applyPoseToCamBtn.addEventListener('click', () => this._applyReviewPoseToCam());
    this.el.savePhotoBtn.addEventListener('click', () => this._saveActiveReviewPhoto());
    this.el.geminiCritiqueBtn.addEventListener('click', () => this._runGeminiDeepCritique());

    // Settings controls
    this.el.opacitySlider.addEventListener('input', () => {
      const v = Number(this.el.opacitySlider.value);
      this.state.arOpacity = v / 100;
      this.el.opacityLabel.textContent = `${v}%`;
    });
    this.el.saveSettingsBtn.addEventListener('click', () => {
      localStorage.setItem(STORAGE_KEYS.opacity, String(Math.round(this.state.arOpacity * 100)));
      const k = this.el.geminiKeyInput.value.trim();
      if (k) localStorage.setItem(STORAGE_KEYS.geminiKey, k);
      else localStorage.removeItem(STORAGE_KEYS.geminiKey);
      this._closeAllSheets();
      this._toast('Đã lưu cài đặt GudoLens');
    });
    this.el.toggleDemoModeBtn.addEventListener('click', () => {
      this._closeAllSheets();
      if (this.state.demoMode) this.startCamera();
      else {
        this._stopCamera();
        this._enterDemoMode('Chế độ Mô phỏng: ' + this.demoPlayer.getCurrentSceneLabel());
      }
    });

    // Close sheets on button or backdrop click
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => this._closeSheet(btn.dataset.close));
    });
    document.querySelectorAll('.sheet-backdrop').forEach((bd) => {
      bd.addEventListener('click', (ev) => {
        if (ev.target === bd) bd.classList.remove('open');
      });
    });
  }

  _initSettingsUi() {
    const pct = Math.round(this.state.arOpacity * 100);
    this.el.opacitySlider.value = String(pct);
    this.el.opacityLabel.textContent = `${pct}%`;
    this.el.geminiKeyInput.value = localStorage.getItem(STORAGE_KEYS.geminiKey) || '';
    this._refreshSettingsStats();
  }

  _refreshSettingsStats() {
    const info = this._getTierInfo();
    this.el.settingsTier.textContent = info.tier;
    this.el.settingsStats.textContent = `${info.shots} ảnh đã chấm · Điểm TB: ${info.shots ? info.avg + '/100' : '--'}`;
  }

  _setEv(evVal) {
    this.state.ev = evVal;
    this.el.evSlider.value = String(evVal);
    this.el.evVal.textContent = `${evVal > 0 ? '+' : ''}${evVal.toFixed(1)}`;
    this._applyVisualFilter();
  }

  _renderGuideStrip() {
    const quickIds = ['auto', 'one-third', 'two-third', 'travel-shot', 'golden-ratio', 'leading-lines', 'symmetry', 'portrait-2', 'vanishing-point', 'aerial-flatlay'];
    const items = quickIds.map((id) => getGuideById(id));
    this.el.guideStrip.innerHTML =
      `<button type="button" class="guide-chip catalog-trigger" id="openCatalogQuickBtn">Kho 16 mẫu ▾</button>` +
      `<button type="button" class="guide-chip scout-chip ${this.state.scoutMode ? 'active' : ''}" id="scoutToggleBtn">🧍 Thế mẫu</button>` +
      items
        .map(
          (g) =>
            `<button type="button" class="guide-chip ${g.id === this.state.guideId ? 'active' : ''}" data-guide="${g.id}">${g.shortName}</button>`
        )
        .join('');

    document.getElementById('openCatalogQuickBtn').addEventListener('click', () => this._openSheet('catalogSheet'));
    document.getElementById('scoutToggleBtn').addEventListener('click', () => {
      this.state.scoutMode = !this.state.scoutMode;
      if (this.state.scoutMode) this.state.guideId = 'auto';
      this.state.lastAnalyzeAt = 0;
      this.state.lastPoseKey = '';
      this._renderGuideStrip();
      this._toast(this.state.scoutMode ? 'Đã bật AI tìm thế đứng mẫu theo phong cảnh' : 'Đã tắt gợi ý thế mẫu');
    });
    this.el.guideStrip.querySelectorAll('[data-guide]').forEach((btn) => {
      btn.addEventListener('click', () => this._selectGuide(btn.dataset.guide));
    });
  }

  _selectGuide(guideId) {
    this.state.guideId = guideId;
    if (guideId !== 'auto') {
      this.state.scoutMode = false;
    }
    this.state.lastAnalyzeAt = 0;
    const g = getGuideById(guideId);
    this._renderGuideStrip();
    this._renderCatalog();
    if (g.recommendedZoom) {
      this._toast(`${g.name} · Gợi ý zoom ${g.recommendedZoom}x`);
    }
  }

  _renderCatalog() {
    this.el.catalogTabs.innerHTML = GUIDE_CATEGORIES.map(
      (c) =>
        `<button type="button" class="cat-tab ${c.id === this.state.catalogCategory ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`
    ).join('');

    this.el.catalogTabs.querySelectorAll('.cat-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.catalogCategory = btn.dataset.cat;
        this._renderCatalog();
      });
    });

    const list = COMPOSITION_GUIDES.filter(
      (g) => this.state.catalogCategory === 'all' || g.category === this.state.catalogCategory || g.id === 'auto'
    );
    this.el.catalogGrid.innerHTML = list
      .map(
        (g) => `
      <button type="button" class="catalog-card ${g.id === this.state.guideId ? 'active' : ''}" data-pick-guide="${g.id}">
        ${renderGuideMiniSvg(g)}
        <div class="card-name">${g.name}</div>
        <div class="card-meta">${g.badge}${g.recommendedZoom ? ` · ${g.recommendedZoom}x` : ''} · ${g.recommendedDistance}</div>
        <div class="card-desc">${g.principle}</div>
      </button>`
      )
      .join('');

    this.el.catalogGrid.querySelectorAll('[data-pick-guide]').forEach((card) => {
      card.addEventListener('click', () => {
        this._selectGuide(card.dataset.pickGuide);
        this._closeSheet('catalogSheet');
      });
    });
  }

  _renderFilters() {
    this.el.filterGrid.innerHTML = FILM_FILTERS.map(
      (f) => `
      <button type="button" class="filter-card ${f.id === this.state.filterId ? 'active' : ''}" data-filter="${f.id}">
        <div class="filter-swatch" style="background:${f.swatch}"></div>
        <div class="card-name">${f.name}</div>
        <div class="card-desc">${f.desc}</div>
      </button>`
    ).join('');

    this.el.filterGrid.querySelectorAll('[data-filter]').forEach((card) => {
      card.addEventListener('click', () => {
        this.state.filterId = card.dataset.filter;
        this._applyVisualFilter();
        this._renderFilters();
        this._closeSheet('filterSheet');
      });
    });
  }

  _loop(timeMs) {
    // Pause live AI vision & demo redraw while a full-screen sheet is open (saves iPhone battery)
    const sheetOpen = Boolean(document.querySelector('.sheet-backdrop.open'));
    if (!sheetOpen) {
      // 1. Render Demo scene if in demo mode
      if (this.state.demoMode) {
        this.demoPlayer.render(timeMs, this.state.zoom);
      }

      // 2. Run Hybrid AI Vision Analysis at ~5Hz (200ms) for zero battery drain
      const sourceEl = this.state.demoMode
        ? this.el.demoCanvas
        : this.el.video.readyState >= 2
          ? this.el.video
          : null;

      if (sourceEl && timeMs - this.state.lastAnalyzeAt >= 190) {
        this.state.lastAnalyzeAt = timeMs;
        const telemetry = this.engine.analyzeFrame(sourceEl, {
          guideId: this.state.guideId,
          gyro: this.state.gyro,
          currentZoom: this.state.zoom,
          currentEv: this.state.ev,
          scoutMode: this.state.scoutMode,
          poseIdx: this.state.poseIdx,
        });
        if (telemetry) {
          this.state.lastTelemetry = telemetry;
          this._updateHud(telemetry);
        }
      }

      // 3. Render 60fps High-DPI AR Guides Overlay
      renderArOverlay(this.el.arCanvas, this.state.lastTelemetry, {
        opacity: this.state.arOpacity,
        gyro: this.state.gyro,
        focusPoint: this.state.focusPoint,
        timeMs,
      });
    }

    requestAnimationFrame((t) => this._loop(t));
  }

  _updateHud(t) {
    this.el.scoreRing.textContent = String(t.score);
    this.el.scoreRing.classList.toggle('perfect', t.isPerfect);
    this.el.scoreRing.classList.toggle('low', t.score < 62);
    this.el.shutterBtn.classList.toggle('perfect', t.isPerfect);

    const autoTag = this.state.guideId === 'auto' ? ` · ${t.activeGuide.shortName}` : '';
    this.el.sceneTag.textContent = `${t.sceneLabel}${autoTag}`;

    this.el.coachPill.textContent = t.coachMsg;
    this.el.coachPill.classList.toggle('perfect', t.coachTone === 'perfect');
    this.el.coachPill.classList.toggle('warn', t.coachTone === 'warn');

    if (t.quickAction && !t.isPerfect) {
      this.el.quickActionBtn.textContent = `✨ ${t.quickAction.label}`;
      this.el.quickActionBtn.classList.add('show');
    } else {
      this.el.quickActionBtn.classList.remove('show');
    }

    if (t.isPerfect && !this.state.wasPerfect && navigator.vibrate) {
      navigator.vibrate(18);
    }
    this.state.wasPerfect = t.isPerfect;

    this._updatePoseDock(t);
  }

  _updatePoseDock(t) {
    const showPose = Boolean(t.scoutActive && !t.hasPerson && t.modelPlan);
    this.el.poseDock.classList.toggle('show', showPose);
    if (!showPose) return;

    const plan = t.modelPlan;
    const key = `${plan.sceneryId}:${plan.selectedPoseIdx}:${plan.side}`;
    if (key !== this.state.lastPoseKey) {
      this.state.lastPoseKey = key;
      this.el.poseChips.innerHTML = plan.poses
        .map(
          (p, idx) =>
            `<button type="button" class="pose-chip ${idx === plan.selectedPoseIdx ? 'active' : ''}" data-live-pose="${idx}">${idx + 1}. ${p.shortLabel}</button>`
        )
        .join('');
      this.el.poseChips.querySelectorAll('[data-live-pose]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.state.poseIdx = Number(btn.dataset.livePose);
          this.state.lastPoseKey = '';
          this.state.lastAnalyzeAt = 0;
          this.engine.lastCoachAt = 0;
        });
      });
      this.el.poseTip.textContent = plan.selectedPose.poseCue;
    }
  }

  _handleShutterClick() {
    if (this.state.timerSec > 0) {
      let left = this.state.timerSec;
      this.el.countdown.textContent = String(left);
      this.el.countdown.classList.add('show');
      const iv = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearInterval(iv);
          this.el.countdown.classList.remove('show');
          this._captureNow();
        } else {
          this.el.countdown.textContent = String(left);
        }
      }, 1000);
    } else {
      this._captureNow();
    }
  }

  _playShutterFeedback() {
    this.el.shutterFlash.classList.add('flash');
    setTimeout(() => this.el.shutterFlash.classList.remove('flash'), 120);
    if (navigator.vibrate) navigator.vibrate(25);
  }

  _captureNow() {
    this._playShutterFeedback();
    const sourceEl = this.state.demoMode ? this.el.demoCanvas : this.el.video;
    const srcW = this.state.demoMode ? this.el.demoCanvas.width : this.el.video.videoWidth || 1280;
    const srcH = this.state.demoMode ? this.el.demoCanvas.height : this.el.video.videoHeight || 960;

    // Match viewfinder aspect ratio & digital zoom cleanly
    const stageRect = this.el.stage.getBoundingClientRect();
    const targetAspect = stageRect.width / Math.max(1, stageRect.height);

    let cropW = srcW;
    let cropH = srcH;
    if (srcW / srcH > targetAspect) {
      cropW = srcH * targetAspect;
    } else {
      cropH = srcW / targetAspect;
    }

    // Apply digital zoom if camera doesn't handle it natively
    const digitalZoom = !this.state.demoMode && !this.state.nativeZoomRange && this.state.zoom > 1 ? this.state.zoom : 1;
    cropW /= digitalZoom;
    cropH /= digitalZoom;
    const sx = (srcW - cropW) / 2;
    const sy = (srcH - cropH) / 2;

    const outCanvas = document.createElement('canvas');
    const maxEdge = 1600;
    const scale = Math.min(1, maxEdge / Math.max(cropW, cropH));
    outCanvas.width = Math.round(cropW * scale);
    outCanvas.height = Math.round(cropH * scale);

    const ctx = outCanvas.getContext('2d');
    ctx.filter = buildCanvasFilterString(this.state.filterId, this.state.ev);
    if (!this.state.demoMode && this.state.facingMode === 'user') {
      ctx.translate(outCanvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(sourceEl, sx, sy, cropW, cropH, 0, 0, outCanvas.width, outCanvas.height);

    const telemetry = this.engine.analyzeFrame(outCanvas, {
      guideId: this.state.guideId,
      gyro: this.state.gyro,
      currentZoom: this.state.zoom,
      currentEv: this.state.ev,
    }) || this.state.lastTelemetry;

    this._finalizeCapturedCanvas(outCanvas, telemetry);
  }

  _analyzeUploadedImage(img) {
    const outCanvas = document.createElement('canvas');
    const maxEdge = 1600;
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
    outCanvas.width = Math.round(img.naturalWidth * scale);
    outCanvas.height = Math.round(img.naturalHeight * scale);
    const ctx = outCanvas.getContext('2d');
    ctx.drawImage(img, 0, 0, outCanvas.width, outCanvas.height);

    // Run fresh analysis twice to settle EMA smoothing cleanly for uploaded image
    let telemetry = this.engine.analyzeFrame(outCanvas, {
      guideId: 'auto',
      gyro: null,
      scoutMode: true,
      poseIdx: this.state.poseIdx,
    });
    telemetry = this.engine.analyzeFrame(outCanvas, {
      guideId: 'auto',
      gyro: null,
      scoutMode: true,
      poseIdx: this.state.poseIdx,
    }) || telemetry;
    this._finalizeCapturedCanvas(outCanvas, telemetry, { fromUpload: true });
  }

  _finalizeCapturedCanvas(outCanvas, telemetry, { fromUpload = false } = {}) {
    const origUrl = outCanvas.toDataURL('image/jpeg', 0.93);
    const cropRect = this.engine.computeSmartCrop(outCanvas, telemetry);

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = Math.max(320, cropRect.w);
    cropCanvas.height = Math.max(320, cropRect.h);
    cropCanvas.getContext('2d').drawImage(
      outCanvas,
      cropRect.x, cropRect.y, cropRect.w, cropRect.h,
      0, 0, cropCanvas.width, cropCanvas.height
    );
    const cropUrl = cropCanvas.toDataURL('image/jpeg', 0.94);

    const modelPlan = telemetry?.modelPlan || buildScenePosePlan({ sceneryId: 'open-scenery' }, this.state.poseIdx);
    const poseUrl = renderPosePlanPreviewUrl(outCanvas, modelPlan, telemetry);

    const critique = this.engine.buildPostShotCritique(telemetry);
    this._recordShotScore(telemetry.score);

    const record = {
      id: `shot_${Date.now()}`,
      createdAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      origUrl,
      cropUrl,
      poseUrl,
      origCanvas: outCanvas,
      modelPlan,
      poseIdx: modelPlan.selectedPoseIdx || 0,
      fromUpload,
      cropNote: cropRect.note,
      telemetry,
      critique,
      geminiText: null,
    };

    this.state.sessionPhotos.unshift(record);
    if (this.state.sessionPhotos.length > 18) this.state.sessionPhotos.pop();
    this.el.galleryBtn.innerHTML = `<img src="${origUrl}" alt="Ảnh gần nhất" />`;

    this._openReview(record);
  }

  _openReview(record) {
    this.state.activeReview = record;
    const { tier } = this._getTierInfo();
    const defaultMode = record.fromUpload && !record.telemetry?.hasPerson ? 'pose' : 'orig';

    this.el.reviewTierBadge.textContent = `${tier} · ${record.telemetry.activeGuide.shortName}`;
    this.el.reviewVerdict.textContent = record.critique.verdict;
    this.el.reviewScoreBig.textContent = `${record.telemetry.score}`;
    this.el.reviewScoreBig.style.color = record.telemetry.score >= 82 ? 'var(--emerald)' : record.telemetry.score >= 68 ? 'var(--yellow)' : 'var(--red)';

    const m = record.telemetry.metrics;
    const rows = [
      ['Bố cục & Điểm vàng', m.composition],
      ['Đường chân trời', m.level],
      ['Ánh sáng & EV', m.lighting],
      ['Độ nét & Tách nền', m.clarity],
      ['Cân bằng khung', m.balance],
    ];
    this.el.reviewMetrics.innerHTML = rows
      .map(([name, val]) => {
        const col = val >= 82 ? 'var(--emerald)' : val >= 68 ? 'var(--yellow)' : 'var(--red)';
        return `
        <div class="metric-row">
          <span>${name}</span>
          <div class="metric-bar"><div class="metric-fill" style="width:${val}%;background:${col}"></div></div>
          <span style="text-align:right;font-weight:700;font-variant-numeric:tabular-nums">${val}</span>
        </div>`;
      })
      .join('');

    this._renderReviewFeedback(record);
    this._renderReviewPosePanel(record);

    const hasGemini = Boolean((localStorage.getItem(STORAGE_KEYS.geminiKey) || '').trim());
    this.el.geminiCritiqueBtn.style.display = hasGemini ? 'block' : 'none';
    this.el.geminiCritiqueBtn.disabled = false;
    this.el.geminiCritiqueBtn.textContent = '✨ AI Gemini Nhận Xét Sâu';

    this._setReviewMode(defaultMode);
    this._openSheet('reviewSheet');
  }

  _renderReviewPosePanel(record) {
    const plan = record.modelPlan;
    if (!plan) return;
    this.el.poseSceneryBadge.textContent = `Cảnh: ${plan.sceneryLabel}`;
    this.el.poseSceneryReason.textContent = plan.sceneryReason || '';

    this.el.reviewPoseChips.innerHTML = plan.poses
      .map(
        (p, idx) =>
          `<button type="button" class="pose-chip ${idx === plan.selectedPoseIdx ? 'active' : ''}" data-rev-pose="${idx}">${idx + 1}. ${p.shortLabel}</button>`
      )
      .join('');

    this.el.reviewPoseChips.querySelectorAll('[data-rev-pose]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextIdx = Number(btn.dataset.revPose);
        record.poseIdx = nextIdx;
        record.modelPlan = buildScenePosePlan(
          {
            sceneryId: plan.sceneryId,
            sceneryReason: plan.sceneryReason,
            ...(plan.sceneryMetrics || {
              leftWeight: plan.side === 'left' ? 1 : 2,
              rightWeight: plan.side === 'left' ? 2 : 1,
              brightZoneX: plan.side === 'left' ? 0.7 : 0.3,
            }),
          },
          nextIdx
        );
        if (record.origCanvas) {
          record.poseUrl = renderPosePlanPreviewUrl(record.origCanvas, record.modelPlan, record.telemetry);
        }
        this._renderReviewPosePanel(record);
        if (this.state.reviewMode === 'pose') {
          this.el.reviewImage.src = record.poseUrl;
        }
      });
    });

    const p = plan.selectedPose;
    this.el.posePlanDetails.innerHTML =
      `<div>📍 <strong>Vị trí đứng mẫu:</strong> ${p.standingSpot}</div>` +
      `<div>🧍 <strong>Thế đứng & tạo dáng:</strong> ${p.poseCue}</div>` +
      `<div>📷 <strong>Góc máy & thông số:</strong> ${plan.cameraRecipe}</div>`;
  }

  _applyReviewPoseToCam() {
    const rec = this.state.activeReview;
    if (!rec?.modelPlan) return;
    const plan = rec.modelPlan;
    this.state.guideId = 'auto';
    this.state.scoutMode = true;
    this.state.poseIdx = rec.poseIdx || 0;
    this.state.lastPoseKey = '';
    this._renderGuideStrip();
    if (typeof plan.recommendedZoom === 'number') this._applyZoom(plan.recommendedZoom);
    if (typeof plan.recommendedEv === 'number') this._setEv(plan.recommendedEv);
    this._closeSheet('reviewSheet');
    this._toast(`Đã áp dáng "${plan.selectedPose.shortLabel}" (${plan.recommendedZoom}x) vào Camera`);
  }

  _renderReviewFeedback(record) {
    const prosHtml = record.critique.pros.map((p) => `<div>✅ ${p}</div>`).join('');
    const tipsHtml = record.critique.tips.map((t) => `<div>💡 ${t}</div>`).join('');
    const gemHtml = record.geminiText
      ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border);color:var(--cyan)">✨ Gemini Vision: ${record.geminiText}</div>`
      : '';
    this.el.reviewFeedback.innerHTML = prosHtml + tipsHtml + gemHtml;
  }

  _setReviewMode(mode) {
    if (!this.state.activeReview) return;
    const rec = this.state.activeReview;
    this.state.reviewMode = mode;
    this.el.viewOrigBtn.classList.toggle('active', mode === 'orig');
    this.el.viewPoseBtn.classList.toggle('active', mode === 'pose');
    this.el.viewCropBtn.classList.toggle('active', mode === 'crop');

    const isPose = mode === 'pose';
    this.el.posePlanPanel.style.display = isPose ? 'flex' : 'none';
    this.el.applyPoseToCamBtn.style.display = isPose ? 'block' : 'none';
    this.el.reviewMetrics.style.display = isPose ? 'none' : 'flex';
    this.el.reviewFeedback.style.display = isPose ? 'none' : 'flex';

    if (mode === 'crop') {
      this.el.reviewImage.src = rec.cropUrl;
      this.el.reviewCropNote.textContent = rec.cropNote;
    } else if (mode === 'pose') {
      this.el.reviewImage.src = rec.poseUrl || rec.origUrl;
      this.el.reviewCropNote.textContent = `Khung vàng chỉ vị trí mẫu đứng & dáng chụp hợp cảnh "${rec.modelPlan?.sceneryLabel || 'Phong cảnh'}".`;
    } else {
      this.el.reviewImage.src = rec.origUrl;
      this.el.reviewCropNote.textContent = 'Đang xem ảnh gốc đầy đủ. Bấm "Tìm thế mẫu" hoặc "AI Cắt tối ưu".';
    }
  }

  async _saveActiveReviewPhoto() {
    const rec = this.state.activeReview;
    if (!rec) return;
    const dataUrl = this.state.reviewMode === 'crop'
      ? rec.cropUrl
      : this.state.reviewMode === 'pose'
        ? (rec.poseUrl || rec.origUrl)
        : rec.origUrl;
    const suffix = this.state.reviewMode === 'crop' ? 'smartcrop' : this.state.reviewMode === 'pose' ? 'poseguide' : 'orig';
    const fileName = `GudoLens_${rec.telemetry.score}pt_${suffix}.jpg`;

    try {
      const resp = await fetch(dataUrl);
      const blob = await resp.blob();
      const file = new File([blob], fileName, { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'GudoLens AI Photo' });
        return;
      }
    } catch {
      // Fall through to standard download
    }

    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    this._toast('Đã tải ảnh xuống máy');
  }

  async _runGeminiDeepCritique() {
    const key = (localStorage.getItem(STORAGE_KEYS.geminiKey) || '').trim();
    const rec = this.state.activeReview;
    if (!key || !rec) return;

    this.el.geminiCritiqueBtn.disabled = true;
    this.el.geminiCritiqueBtn.textContent = 'Đang phân tích...';
    try {
      const base64 = rec.origUrl.split(',')[1];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: 'Bạn là nhiếp ảnh gia chuyên nghiệp. Nhận xét ảnh này bằng tiếng Việt ngắn gọn đúng 3 ý (bố cục, ánh sáng, 1 bước chỉnh để đẹp hơn), tối đa 60 chữ.' },
              { inline_data: { mime_type: 'image/jpeg', data: base64 } },
            ],
          }],
        }),
      });
      const json = await res.json();
      const txt = json?.candidates?.[0]?.content?.parts?.[0]?.text || 'Không nhận được phản hồi từ Gemini.';
      rec.geminiText = txt.replace(/\*/g, '').trim();
      this._renderReviewFeedback(rec);
    } catch {
      rec.geminiText = 'Lỗi kết nối Gemini API — kiểm tra lại API key trong Cài đặt.';
      this._renderReviewFeedback(rec);
    } finally {
      this.el.geminiCritiqueBtn.disabled = false;
      this.el.geminiCritiqueBtn.textContent = '✨ AI Gemini Nhận Xét Sâu';
    }
  }

  _renderGallery() {
    const list = this.state.sessionPhotos;
    this.el.galleryEmpty.style.display = list.length ? 'none' : 'block';
    this.el.galleryGrid.innerHTML = list
      .map(
        (item, idx) => `
      <button type="button" class="gallery-item" data-gidx="${idx}">
        <img src="${item.origUrl}" alt="Ảnh ${idx + 1}" />
        <span class="gallery-score">${item.telemetry.score}đ</span>
      </button>`
      )
      .join('');

    this.el.galleryGrid.querySelectorAll('[data-gidx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = this.state.sessionPhotos[Number(btn.dataset.gidx)];
        if (item) {
          this._closeSheet('gallerySheet');
          this._openReview(item);
        }
      });
    });
  }

  _openSheet(id) {
    document.getElementById(id)?.classList.add('open');
  }

  _closeSheet(id) {
    document.getElementById(id)?.classList.remove('open');
  }

  _closeAllSheets() {
    document.querySelectorAll('.sheet-backdrop').forEach((s) => s.classList.remove('open'));
  }

  _toast(msg) {
    this.el.coachPill.textContent = msg;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__gudolens = new GudoLensApp();
});
