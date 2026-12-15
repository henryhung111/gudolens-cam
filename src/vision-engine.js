/**
 * GudoLens Hybrid Real-Time AI Vision & Composition Engine
 *
 * Layer 1 (Instant, 0ms offline):
 *   - Luminance / Highlight / Shadow exposure histogram
 *   - Sobel Horizontal Edge & Sky-Ground Horizon line estimator
 *   - Multi-zone Saliency / Foreground Subject bounding box tracker
 *   - Laplacian sharpness estimator + Visual weight balance
 * Layer 2 (Neural AI, async upgrade):
 *   - TensorFlow.js + COCO-SSD (80 classes) for semantic subject detection
 *     (person, food/cup/bowl, vehicles, pets, furniture, etc.)
 * Layer 3 (Gyroscope Sensor Fusion):
 *   - iOS DeviceOrientation roll & pitch fused with CV horizon angle
 */

import { getGuideById } from './guides.js';
import { buildScenePosePlan } from './pose-advisor.js';

const FOOD_CLASSES = new Set([
  'cup', 'wine glass', 'fork', 'knife', 'spoon', 'bowl',
  'banana', 'apple', 'sandwich', 'orange', 'broccoli', 'carrot',
  'hot dog', 'pizza', 'donut', 'cake', 'bottle', 'dining table',
]);

const INDOOR_CLASSES = new Set(['chair', 'couch', 'dining table', 'cup', 'potted plant', 'laptop', 'book', 'tv']);
const WATER_CLASSES = new Set(['boat', 'surfboard']);

const PORTRAIT_CLASSES = new Set(['person']);

const CLASS_VI = {
  person: 'Người',
  cup: 'Ly / Cốc',
  'wine glass': 'Ly',
  bowl: 'Bát / Đĩa',
  bottle: 'Chai nước',
  cake: 'Bánh',
  pizza: 'Đồ ăn',
  sandwich: 'Đồ ăn',
  'dining table': 'Bàn ăn',
  car: 'Ô tô',
  motorcycle: 'Xe máy',
  bicycle: 'Xe đạp',
  dog: 'Cún cưng',
  cat: 'Mèo',
  bird: 'Chim',
  'potted plant': 'Cây xanh',
  chair: 'Ghế',
  bench: 'Ghế đá',
  boat: 'Thuyền',
  umbrella: 'Ô dù',
  handbag: 'Túi xách',
  backpack: 'Ba lô',
  laptop: 'Laptop',
  'cell phone': 'Điện thoại',
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export class VisionCompositionEngine {
  constructor() {
    this.workCanvas = document.createElement('canvas');
    this.workCanvas.width = 160;
    this.workCanvas.height = 120;
    this.workCtx = this.workCanvas.getContext('2d', { willReadFrequently: true });

    this.cocoModel = null;
    this.modelState = 'idle'; // idle | loading | ready | offline
    this.lastDetections = [];
    this.lastDetectAt = 0;
    this.detectCooldownMs = 750;
    this.detectInFlight = false;

    // Smoothed subject tracking box (normalized 0..1)
    this.smoothSubject = null;
    this.smoothHorizonY = 0.5;
    this.smoothScore = 72;

    // Coaching message debounce to prevent flicker
    this.lastCoachMsg = 'Giơ máy hướng về cảnh để AI phân tích bố cục';
    this.lastCoachAt = 0;
    this.lastCoachAction = null;
    this.lastAutoGuideId = 'one-third';
  }

  async loadNeuralModel(onStatus) {
    if (this.modelState === 'loading' || this.modelState === 'ready') return;
    this.modelState = 'loading';
    onStatus?.('loading', 'Đang nạp AI 80 vật thể...');
    try {
      // Dynamically load TFJS + COCO-SSD from jsDelivr CDN (non-blocking)
      if (!window.tf) {
        await this._loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
      }
      if (!window.cocoSsd) {
        await this._loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
      }
      if (window.cocoSsd) {
        this.cocoModel = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
        this.modelState = 'ready';
        onStatus?.('ready', 'AI 80 vật thể sẵn sàng');
      } else {
        throw new Error('cocoSsd unavailable');
      }
    } catch {
      this.modelState = 'offline';
      onStatus?.('offline', 'AI Saliency cục bộ');
    }
  }

  _loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  /**
   * Analyze a video or canvas frame and return full real-time telemetry + score + coaching.
   */
  analyzeFrame(sourceEl, { guideId = 'auto', gyro = null, currentZoom = 1, currentEv = 0, scoutMode = false, poseIdx = 0 } = {}) {
    const W = this.workCanvas.width;
    const H = this.workCanvas.height;
    const ctx = this.workCtx;

    try {
      ctx.drawImage(sourceEl, 0, 0, W, H);
    } catch {
      return null;
    }

    const imgData = ctx.getImageData(0, 0, W, H);
    const data = imgData.data;

    // 1. Trigger async COCO-SSD with adaptive throttling (keeps UI 60fps on every device)
    const now = performance.now();
    if (this.cocoModel && !this.detectInFlight && now - this.lastDetectAt > this.detectCooldownMs) {
      this.detectInFlight = true;
      const t0 = now;
      this.cocoModel
        .detect(this.workCanvas, 5, 0.42)
        .then((preds) => {
          this.lastDetections = (preds || []).map((p) => ({
            cls: p.class,
            labelVi: CLASS_VI[p.class] || p.class,
            score: p.score,
            x: clamp(p.bbox[0] / W, 0, 1),
            y: clamp(p.bbox[1] / H, 0, 1),
            w: clamp(p.bbox[2] / W, 0.02, 1),
            h: clamp(p.bbox[3] / H, 0.02, 1),
          }));
        })
        .catch(() => {})
        .finally(() => {
          const elapsed = performance.now() - t0;
          this.detectCooldownMs = clamp(Math.round(elapsed * 3.5), 750, 4000);
          this.lastDetectAt = performance.now();
          this.detectInFlight = false;
        });
    }

    // 2. Fast grayscale, exposure histogram, sharpness, balance, horizon & saliency
    const gray = new Float32Array(W * H);
    let sumLum = 0;
    let sumLumSq = 0;
    let highlights = 0;
    let shadows = 0;
    let leftWeight = 0;
    let rightWeight = 0;
    let topBlueSky = 0;
    let topSunsetWarm = 0;
    let topPixels = 0;
    let warmDiffSum = 0;
    let greenPixels = 0;
    let brightXSum = 0;
    let brightCount = 0;

    for (let y = 0; y < H; y++) {
      const rowOff = y * W;
      for (let x = 0; x < W; x++) {
        const i = (rowOff + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        gray[rowOff + x] = lum;
        sumLum += lum;
        sumLumSq += lum * lum;
        warmDiffSum += r - b;
        if (lum >= 244) highlights++;
        if (lum <= 18) shadows++;
        if (g > r + 8 && g > b + 8) greenPixels++;
        if (lum >= 185) {
          brightXSum += x / W;
          brightCount++;
        }

        if (y < H * 0.52) {
          topPixels++;
          if ((b > r + 10 && b > 100) || (lum > 180 && Math.abs(r - g) < 18 && Math.abs(g - b) < 18)) {
            topBlueSky++;
          }
          if (r > b + 20 && r > 120) {
            topSunsetWarm++;
          }
        }
      }
    }

    const totalPx = W * H;
    const meanLum = sumLum / totalPx;
    const stdLum = Math.sqrt(Math.max(0, sumLumSq / totalPx - meanLum * meanLum));
    const highlightPct = (highlights / totalPx) * 100;
    const shadowPct = (shadows / totalPx) * 100;
    const skyRatio = topPixels ? topBlueSky / topPixels : 0;
    const sunsetRatio = topPixels ? topSunsetWarm / topPixels : 0;
    const meanWarmth = warmDiffSum / totalPx;
    const greenRatio = greenPixels / totalPx;
    const brightZoneX = brightCount ? brightXSum / brightCount : 0.5;

    // 3. Sobel edge energy -> Horizon row detector + Saliency grid (16x12) + Sharpness
    const GW = 16;
    const GH = 12;
    const cellEnergy = new Float32Array(GW * GH);
    const rowHorizEnergy = new Float32Array(H);
    let sharpSum = 0;
    let totalEdge = 0;
    let verticalEdgeSum = 0;
    let horizEdgeSum = 0;
    let diagLeftLower = 0;
    let diagRightLower = 0;

    for (let y = 1; y < H - 1; y++) {
      const r0 = (y - 1) * W;
      const r1 = y * W;
      const r2 = (y + 1) * W;
      const gyCell = Math.min(GH - 1, Math.floor((y / H) * GH));
      for (let x = 1; x < W - 1; x++) {
        const gx =
          -gray[r0 + x - 1] + gray[r0 + x + 1]
          - 2 * gray[r1 + x - 1] + 2 * gray[r1 + x + 1]
          - gray[r2 + x - 1] + gray[r2 + x + 1];
        const gy =
          -gray[r0 + x - 1] - 2 * gray[r0 + x] - gray[r0 + x + 1]
          + gray[r2 + x - 1] + 2 * gray[r2 + x] + gray[r2 + x + 1];
        const ax = Math.abs(gx);
        const ay = Math.abs(gy);
        const mag = ax + ay;
        sharpSum += mag;
        verticalEdgeSum += ax;
        horizEdgeSum += ay;

        if (y >= H * 0.45 && ax > 16 && ay > 16 && ax < ay * 2.6 && ay < ax * 2.6) {
          if (x < W * 0.46) diagLeftLower++;
          else if (x > W * 0.54) diagRightLower++;
        }

        if (ay > ax * 1.4 && ay > 38) {
          rowHorizEnergy[y] += ay;
        }
        const gxCell = Math.min(GW - 1, Math.floor((x / W) * GW));
        cellEnergy[gyCell * GW + gxCell] += mag;

        if (x < W / 2) leftWeight += mag;
        else rightWeight += mag;
        totalEdge += mag;
      }
    }

    const lowerHalfPx = Math.max(1, (W - 2) * Math.floor(H * 0.52));
    const leadingSymScore = Math.min(diagLeftLower, diagRightLower) / (lowerHalfPx * 0.03);
    let lowerWaterBlue = 0;
    let lowerPx = 0;
    for (let y = Math.floor(H * 0.58); y < H; y++) {
      const rowOff = y * W;
      for (let x = 0; x < W; x++) {
        const i = (rowOff + x) * 4;
        lowerPx++;
        if (data[i + 2] > data[i] + 18 && data[i + 2] > data[i + 1] + 6) lowerWaterBlue++;
      }
    }
    const lowerWaterRatio = lowerPx ? lowerWaterBlue / lowerPx : 0;

    const sharpnessRaw = sharpSum / ((W - 2) * (H - 2));
    // Horizon estimation in vertical band 18%..82%
    let bestHorizonY = 0.5;
    let bestHorizonScore = 0;
    for (let y = Math.floor(H * 0.18); y <= Math.floor(H * 0.82); y++) {
      const band = (rowHorizEnergy[y - 1] || 0) + rowHorizEnergy[y] * 1.5 + (rowHorizEnergy[y + 1] || 0);
      if (band > bestHorizonScore) {
        bestHorizonScore = band;
        bestHorizonY = y / H;
      }
    }
    const hasClearHorizon = bestHorizonScore > W * 55;
    if (hasClearHorizon) {
      this.smoothHorizonY = lerp(this.smoothHorizonY, bestHorizonY, 0.25);
    }

    // 4. Primary Subject Selection (COCO-SSD preferred, Saliency fallback)
    let rawSubject = null;
    let sceneType = 'scenery';
    let sceneLabel = 'Phong cảnh';

    const cleanDetections = this.lastDetections.filter(
      (d) => !(d.cls === 'airplane' && d.score < 0.92)
    );
    const persons = cleanDetections.filter((d) => PORTRAIT_CLASSES.has(d.cls));
    const foods = cleanDetections.filter((d) => FOOD_CLASSES.has(d.cls));

    if (persons.length > 0) {
      // Pick largest confident person
      persons.sort((a, b) => b.w * b.h - a.w * a.h);
      rawSubject = persons[0];
      sceneType = rawSubject.h > 0.35 ? 'portrait' : 'scenery';
      sceneLabel = rawSubject.h > 0.35 ? 'Chân dung' : 'Du lịch & Cảnh';
    } else if (foods.length > 0) {
      foods.sort((a, b) => b.w * b.h - a.w * a.h);
      rawSubject = foods[0];
      sceneType = 'food';
      sceneLabel = 'Đồ ăn & Café';
    } else if (cleanDetections.length > 0) {
      const top = [...cleanDetections].sort((a, b) => b.score * b.w * b.h - a.score * a.w * a.h)[0];
      rawSubject = top;
      sceneType = 'scenery';
      sceneLabel = top.labelVi;
    } else {
      // Fallback: Saliency bounding box from high-energy region
      let maxCell = 0;
      for (let i = 0; i < cellEnergy.length; i++) {
        if (cellEnergy[i] > maxCell) maxCell = cellEnergy[i];
      }
      const thresh = maxCell * 0.46;
      let minX = GW, maxX = 0, minY = GH, maxY = 0, count = 0;
      for (let cy = 1; cy < GH - 1; cy++) {
        for (let cx = 1; cx < GW - 1; cx++) {
          if (cellEnergy[cy * GW + cx] >= thresh && maxCell > 600) {
            minX = Math.min(minX, cx);
            maxX = Math.max(maxX, cx);
            minY = Math.min(minY, cy);
            maxY = Math.max(maxY, cy);
            count++;
          }
        }
      }
      if (count > 0) {
        rawSubject = {
          cls: 'focal',
          labelVi: 'Điểm nhấn cảnh',
          score: 0.72,
          x: clamp(minX / GW, 0.04, 0.9),
          y: clamp(minY / GH, 0.04, 0.9),
          w: clamp((maxX - minX + 1) / GW, 0.12, 0.85),
          h: clamp((maxY - minY + 1) / GH, 0.12, 0.85),
        };
      }
      if (verticalEdgeSum > horizEdgeSum * 1.15 && skyRatio < 0.35) {
        sceneType = 'architecture';
        sceneLabel = 'Kiến trúc';
      } else if (skyRatio >= 0.25 || hasClearHorizon) {
        sceneType = 'scenery';
        sceneLabel = 'Phong cảnh';
      } else {
        sceneType = 'scenery';
        sceneLabel = 'Đời thường';
      }
    }

    // Smooth subject box via EMA
    if (rawSubject) {
      if (!this.smoothSubject) {
        this.smoothSubject = { ...rawSubject };
      } else {
        this.smoothSubject = {
          ...rawSubject,
          x: lerp(this.smoothSubject.x, rawSubject.x, 0.32),
          y: lerp(this.smoothSubject.y, rawSubject.y, 0.32),
          w: lerp(this.smoothSubject.w, rawSubject.w, 0.32),
          h: lerp(this.smoothSubject.h, rawSubject.h, 0.32),
        };
      }
    } else {
      this.smoothSubject = null;
    }

    // 4b. Classify rich scenery profile for Scene-to-Pose recommendation
    const hasIndoorObj = this.lastDetections.some((d) => INDOOR_CLASSES.has(d.cls));
    const hasWaterObj = this.lastDetections.some((d) => WATER_CLASSES.has(d.cls));
    let sceneryId = 'open-scenery';
    let sceneryReason = 'Không gian mở — ưu tiên tỷ lệ 1/3 lệch tâm cho mẫu';

    if (meanLum < 72 && highlightPct >= 0.8) {
      sceneryId = 'night-lights';
      sceneryReason = 'Ánh sáng tối + nguồn đèn nền (hợp 2x bokeh)';
    } else if (foods.length > 0 || (meanWarmth > 14 && skyRatio < 0.22 && (hasIndoorObj || meanLum < 155))) {
      sceneryId = 'cafe-indoor';
      sceneryReason = 'Ánh đèn ấm / nội thất quán café hoặc nhà hàng';
    } else if (greenRatio > 0.12) {
      sceneryId = 'mountain-nature';
      sceneryReason = 'Mảng cây xanh / thiên nhiên núi đồi';
    } else if (leadingSymScore >= 0.22 && !hasWaterObj && sunsetRatio < 0.12) {
      sceneryId = 'leading-path';
      sceneryReason = 'Phát hiện đường dẫn hai bên hội tụ về tâm';
    } else if (hasClearHorizon && (sunsetRatio >= 0.12 || lowerWaterRatio >= 0.22 || hasWaterObj || (skyRatio >= 0.30 && this.smoothHorizonY >= 0.45))) {
      sceneryId = 'sunset-sea';
      sceneryReason = sunsetRatio >= 0.12
        ? 'Chân trời rõ + ánh hoàng hôn ấm'
        : 'Đường chân trời rộng + mặt biển/bầu trời thoáng';
    } else if (verticalEdgeSum > horizEdgeSum * 1.15 && skyRatio < 0.38) {
      sceneryId = 'architecture-street';
      sceneryReason = 'Nhiều trục đứng kiến trúc / dãy phố';
    }

    const modelPlan = buildScenePosePlan(
      { sceneryId, sceneryReason, leftWeight, rightWeight, brightZoneX },
      poseIdx
    );

    // 5. Resolve active guide (if 'auto', intelligently match best template)
    let effectiveGuideId = guideId;
    if (guideId === 'auto') {
      if (scoutMode && persons.length === 0) {
        effectiveGuideId = modelPlan.guideId;
      } else if (sceneType === 'portrait' && this.smoothSubject) {
        effectiveGuideId = this.smoothSubject.h > 0.62 ? 'portrait-2' : 'portrait-1';
      } else if (sceneType === 'food' && !scoutMode) {
        const isTopDown = gyro?.active && Math.abs(gyro.beta) < 18 && Math.abs(gyro.gamma) < 18;
        effectiveGuideId = isTopDown ? 'aerial-flatlay' : 'vanishing-point';
      } else if (sceneType === 'architecture') {
        effectiveGuideId = 'symmetry';
      } else if (persons.length > 0 && persons[0].h <= 0.35) {
        effectiveGuideId = 'travel-shot';
      } else {
        effectiveGuideId = skyRatio > 0.42 ? 'one-third' : 'two-third';
      }
      this.lastAutoGuideId = effectiveGuideId;
    }

    const baseGuide = getGuideById(effectiveGuideId);
    const scoutActive = Boolean(scoutMode || (guideId === 'auto' && persons.length === 0 && foods.length === 0));
    const activeGuide = scoutActive
      ? {
          ...baseGuide,
          silhouette: modelPlan.selectedPose.silhouette,
          lookDir: modelPlan.lookDir,
          targetBoxes: [
            {
              ...modelPlan.placementBox,
              kind: 'pose',
            },
          ],
        }
      : baseGuide;

    // 6. Compute 5-Axis Photographic Scores
    // 6a. Level / Tilt score
    let rollDeg = 0;
    let pitchErr = 0;
    let levelScore = 92;
    if (gyro?.active) {
      rollDeg = gyro.rollDeg || 0;
      if (activeGuide.pitchMode === 'topdown') {
        const flatDist = Math.hypot(gyro.beta || 0, gyro.gamma || 0);
        pitchErr = flatDist;
        levelScore = clamp(Math.round(100 - flatDist * 3.2), 25, 100);
      } else {
        const absRoll = Math.abs(rollDeg);
        levelScore = absRoll <= 1.2 ? 100 : clamp(Math.round(100 - (absRoll - 1.2) * 7.5), 25, 99);
      }
    }

    // 6b. Composition & Subject Placement score + Directional Vector
    let compScore = 76;
    let deltaX = 0;
    let deltaY = 0;
    let sizeHint = null; // 'closer' | 'back' | null

    const primaryBox = activeGuide.targetBoxes?.[0];
    if (scoutActive && persons.length === 0) {
      if (hasClearHorizon && activeGuide.targetHorizonY) {
        const hErr = Math.abs(this.smoothHorizonY - activeGuide.targetHorizonY);
        compScore = clamp(Math.round(92 - hErr * 120), 62, 96);
        deltaY = activeGuide.targetHorizonY - this.smoothHorizonY;
      } else {
        compScore = 82;
      }
    } else if (activeGuide.category === 'scenery' && activeGuide.targetHorizonY && activeGuide.id !== 'travel-shot' && activeGuide.id !== 'golden-ratio' && !scoutActive) {
      if (hasClearHorizon) {
        const hErr = Math.abs(this.smoothHorizonY - activeGuide.targetHorizonY);
        compScore = clamp(Math.round(100 - hErr * 180), 35, 100);
        deltaY = activeGuide.targetHorizonY - this.smoothHorizonY;
      } else if (this.smoothSubject && primaryBox) {
        const scx = this.smoothSubject.x + this.smoothSubject.w / 2;
        const scy = this.smoothSubject.y + this.smoothSubject.h / 2;
        const tcx = primaryBox.x + primaryBox.w / 2;
        const tcy = primaryBox.y + primaryBox.h / 2;
        const dist = Math.hypot(scx - tcx, scy - tcy);
        compScore = clamp(Math.round(100 - dist * 135), 40, 98);
        deltaX = tcx - scx;
        deltaY = tcy - scy;
      }
    } else if (this.smoothSubject && primaryBox) {
      const scx = this.smoothSubject.x + this.smoothSubject.w / 2;
      const scy = this.smoothSubject.y + this.smoothSubject.h / 2;
      const tcx = primaryBox.x + primaryBox.w / 2;
      const tcy = primaryBox.y + primaryBox.h / 2;
      deltaX = tcx - scx;
      deltaY = tcy - scy;
      const dist = Math.hypot(deltaX, deltaY);

      const subjArea = this.smoothSubject.w * this.smoothSubject.h;
      const targetArea = primaryBox.w * primaryBox.h;
      const areaRatio = subjArea / Math.max(0.02, targetArea);
      let sizePenalty = 0;
      if (areaRatio < 0.32) {
        sizeHint = 'closer';
        sizePenalty = 14;
      } else if (areaRatio > 2.2) {
        sizeHint = 'back';
        sizePenalty = 14;
      }
      // Edge cut-off check
      const cutPenalty = (this.smoothSubject.y < 0.02 || this.smoothSubject.x < 0.015 || (this.smoothSubject.x + this.smoothSubject.w) > 0.985) ? 10 : 0;
      compScore = clamp(Math.round(100 - dist * 150 - sizePenalty - cutPenalty), 32, 100);
    }

    // 6c. Exposure / Lighting score
    let lightScore = 95;
    let evSuggestion = null;
    if (highlightPct > 18) {
      lightScore -= Math.min(35, Math.round((highlightPct - 18) * 1.4));
      evSuggestion = clamp(Number((currentEv - 0.5).toFixed(1)), -1.5, 1.5);
    } else if (meanLum > 205) {
      lightScore -= 22;
      evSuggestion = clamp(Number((currentEv - 0.5).toFixed(1)), -1.5, 1.5);
    } else if (meanLum < 68 || shadowPct > 28) {
      lightScore -= 24;
      evSuggestion = clamp(Number((currentEv + 0.5).toFixed(1)), -1.5, 1.5);
    }
    if (stdLum < 28) lightScore -= 12; // flat/hazy contrast
    lightScore = clamp(lightScore, 30, 100);

    // 6d. Clarity / Sharpness score
    const clarityScore = clamp(Math.round(45 + sharpnessRaw * 1.15), 40, 100);

    // 6e. Visual Balance & Breathing Room score
    const lrBalance = totalEdge > 0 ? Math.abs(leftWeight - rightWeight) / totalEdge : 0;
    const balanceScore = clamp(Math.round(98 - lrBalance * 48), 45, 100);

    // Weighted overall score
    const rawTotal = Math.round(
      compScore * 0.36 +
      levelScore * 0.22 +
      lightScore * 0.18 +
      clarityScore * 0.12 +
      balanceScore * 0.12
    );
    this.smoothScore = Math.round(lerp(this.smoothScore, rawTotal, 0.35));

    // 7. Priority Live AI Coaching Instruction + 1-Tap Quick Action (debounced 420ms)
    let coachMsg = '';
    let coachTone = 'guide'; // guide | warn | perfect
    let quickAction = null;

    if (gyro?.active && activeGuide.pitchMode === 'topdown' && pitchErr > 6) {
      coachMsg = `Giữ máy song song mặt bàn (lệch ${pitchErr.toFixed(0)}°)`;
      coachTone = 'warn';
    } else if (gyro?.active && Math.abs(rollDeg) > 2.2) {
      coachMsg = rollDeg > 0
        ? `Máy nghiêng phải ${Math.abs(rollDeg).toFixed(1)}° — xoay nhẹ sang trái`
        : `Máy nghiêng trái ${Math.abs(rollDeg).toFixed(1)}° — xoay nhẹ sang phải`;
      coachTone = 'warn';
    } else if (scoutActive && persons.length === 0) {
      const p = modelPlan.selectedPose;
      coachMsg = `${modelPlan.sceneryLabel}: Đưa mẫu vào ${modelPlan.sideLabel} · Dáng "${p.shortLabel}"`;
      coachTone = 'guide';
      const needZoom = Math.abs(modelPlan.recommendedZoom - currentZoom) >= 0.4;
      const needEv = Math.abs(modelPlan.recommendedEv - currentEv) >= 0.2;
      if (needZoom || needEv) {
        const parts = [];
        if (needZoom) parts.push(`${modelPlan.recommendedZoom}x`);
        if (needEv) parts.push(`EV ${modelPlan.recommendedEv > 0 ? '+' : ''}${modelPlan.recommendedEv}`);
        quickAction = {
          type: 'recipe',
          zoom: modelPlan.recommendedZoom,
          ev: modelPlan.recommendedEv,
          label: `Áp ${parts.join(' · ')}`,
        };
      }
    } else if (evSuggestion !== null && Math.abs(evSuggestion - currentEv) >= 0.3) {
      coachMsg = evSuggestion < currentEv
        ? 'Ánh sáng hơi gắt — hạ nhẹ phơi sáng để giữ chi tiết trời'
        : 'Khung hơi tối — tăng sáng nhẹ để chủ thể nổi khối';
      coachTone = 'guide';
      quickAction = {
        type: 'ev',
        value: evSuggestion,
        label: `Chỉnh EV ${evSuggestion > 0 ? '+' : ''}${evSuggestion}`,
      };
    } else if (Math.abs(deltaX) > 0.10 || Math.abs(deltaY) > 0.10) {
      if (Math.abs(deltaX) >= Math.abs(deltaY)) {
        coachMsg = deltaX > 0
          ? 'Lia máy nhẹ sang trái để đưa chủ thể vào khung vàng'
          : 'Lia máy nhẹ sang phải để đưa chủ thể vào khung vàng';
      } else {
        coachMsg = deltaY > 0
          ? 'Hơi ngẩng máy lên để căn đúng đường vàng'
          : 'Hơi cúi máy xuống để căn đúng đường vàng';
      }
      coachTone = 'guide';
    } else if (sizeHint === 'closer') {
      const nextZ = activeGuide.recommendedZoom || Math.min(3, Number((currentZoom + 0.5).toFixed(1)));
      coachMsg = 'Chủ thể hơi nhỏ — tiến gần thêm hoặc tăng zoom';
      coachTone = 'guide';
      if (nextZ > currentZoom + 0.1) {
        quickAction = { type: 'zoom', value: nextZ, label: `Áp Zoom ${nextZ}x` };
      }
    } else if (sizeHint === 'back') {
      coachMsg = 'Hơi sát khung — lùi 1 bước cho bố cục có khoảng thở';
      coachTone = 'guide';
      if (currentZoom > 1.0) {
        quickAction = { type: 'zoom', value: 1.0, label: 'Về Zoom 1x' };
      }
    } else if (activeGuide.recommendedZoom && Math.abs(activeGuide.recommendedZoom - currentZoom) >= 0.5 && this.smoothScore < 86) {
      coachMsg = `Mẫu "${activeGuide.shortName}" đẹp nhất ở mức ${activeGuide.recommendedZoom}x`;
      coachTone = 'guide';
      quickAction = {
        type: 'zoom',
        value: activeGuide.recommendedZoom,
        label: `Zoom ${activeGuide.recommendedZoom}x`,
      };
    } else if (this.smoothScore >= 85) {
      coachMsg = `HOÀN HẢO (${this.smoothScore}đ) — Giữ chắc tay và bấm chụp!`;
      coachTone = 'perfect';
    } else {
      coachMsg = `${activeGuide.shortName}: ${activeGuide.steps[0]}`;
      coachTone = 'guide';
    }

    if (now - this.lastCoachAt > 420 || coachTone === 'perfect') {
      this.lastCoachMsg = coachMsg;
      this.lastCoachAction = quickAction;
      this.lastCoachAt = now;
    }

    return {
      score: this.smoothScore,
      isPerfect: this.smoothScore >= 85 && !(scoutActive && persons.length === 0),
      hasPerson: persons.length > 0,
      scoutActive,
      modelPlan,
      sceneType,
      sceneLabel,
      effectiveGuideId,
      activeGuide,
      subject: this.smoothSubject,
      detections: this.lastDetections,
      horizonY: hasClearHorizon ? this.smoothHorizonY : null,
      deltaX,
      deltaY,
      rollDeg,
      pitchErr,
      coachMsg: this.lastCoachMsg,
      coachTone,
      quickAction: this.lastCoachAction,
      metrics: {
        composition: compScore,
        level: levelScore,
        lighting: lightScore,
        clarity: clarityScore,
        balance: balanceScore,
        meanLum: Math.round(meanLum),
        highlightPct: Number(highlightPct.toFixed(1)),
      },
    };
  }

  /**
   * Compute an AI-optimized Smart Reframe Crop on a full captured image canvas
   * (Before vs After GudoCam visualizer).
   */
  computeSmartCrop(canvasEl, telemetry) {
    const W = canvasEl.width;
    const H = canvasEl.height;
    const subject = telemetry?.subject;
    const guide = telemetry?.activeGuide;
    const targetBox = guide?.targetBoxes?.[0];

    // Default clean 88% crop aligned toward rule-of-thirds / subject center
    let cropScale = 0.88;
    let targetCx = 0.5;
    let targetCy = 0.5;

    if (subject && targetBox) {
      const scx = subject.x + subject.w / 2;
      const scy = subject.y + subject.h / 2;
      const tcx = targetBox.x + targetBox.w / 2;
      const tcy = targetBox.y + targetBox.h / 2;
      // Shift crop window so subject lands closer to golden target box
      const shiftX = scx - tcx * cropScale;
      const shiftY = scy - tcy * cropScale;
      const x = clamp(shiftX, 0, 1 - cropScale);
      const y = clamp(shiftY, 0, 1 - cropScale);
      return {
        x: Math.round(x * W),
        y: Math.round(y * H),
        w: Math.round(cropScale * W),
        h: Math.round(cropScale * H),
        note: `AI căn lại chủ thể vào vùng "${targetBox.label}" và cắt gọn rìa thừa.`,
      };
    }

    if (telemetry?.horizonY && guide?.targetHorizonY) {
      const hY = telemetry.horizonY;
      const desired = guide.targetHorizonY;
      const yNorm = clamp(hY - desired * cropScale, 0, 1 - cropScale);
      return {
        x: Math.round(((1 - cropScale) / 2) * W),
        y: Math.round(yNorm * H),
        w: Math.round(cropScale * W),
        h: Math.round(cropScale * H),
        note: `AI chỉnh lại đường chân trời về chuẩn ${Math.round(desired * 100)}% chiều cao khung.`,
      };
    }

    return {
      x: Math.round((targetCx - cropScale / 2) * W),
      y: Math.round((targetCy - cropScale / 2) * H),
      w: Math.round(cropScale * W),
      h: Math.round(cropScale * H),
      note: 'AI tinh gọn viền ngoài để tăng độ tập trung vào bố cục chính.',
    };
  }

  /**
   * Generate detailed post-shot Vietnamese photographic feedback & improvement checklist.
   */
  buildPostShotCritique(telemetry) {
    const m = telemetry.metrics;
    const pros = [];
    const tips = [];

    if (m.composition >= 82) pros.push(`Bố cục theo mẫu "${telemetry.activeGuide.shortName}" cân đối, chủ thể rơi trúng điểm hút mắt.`);
    else tips.push(`Đưa chủ thể sát hơn vào khung vàng của mẫu "${telemetry.activeGuide.shortName}" (hoặc dùng nút AI Cắt lại bên trên).`);

    if (m.level >= 88) pros.push('Đường chân trời và trục máy giữ rất thẳng, không bị nghiêng góc.');
    else tips.push('Bật khóa cân bằng ngang 0° để đường chân trời và cạnh công trình thẳng tuyệt đối.');

    if (m.lighting >= 82) pros.push('Ánh sáng hài hòa, không bị cháy trắng bầu trời hay bệt vùng tối.');
    else if (m.highlightPct > 15) tips.push(`Vùng sáng mạnh chiếm ${m.highlightPct}% — lần tới hạ nhẹ thanh EV xuống -0.5 để cứu mây/trời.`);
    else tips.push('Ảnh hơi thiếu sáng — xoay nhẹ về phía nguồn sáng tự nhiên hoặc tăng EV +0.5.');

    if (m.clarity >= 78) pros.push('Độ nét và tách nền rõ ràng.');
    else tips.push('Giữ chắc tay thêm 0.5 giây khi bấm chụp và chạm vào chủ thể để lấy nét.');

    if (m.balance < 72) {
      tips.push('Phân bổ trọng lượng trái/phải hơi lệch — lùi 1 bước tạo khoảng thở cho khung.');
    }

    if (pros.length === 0) pros.push('Góc nhìn tự nhiên, khoảnh khắc tốt.');
    if (tips.length === 0) tips.push('Khung hình đạt chuẩn cao — Sếp có thể lưu trực tiếp về máy!');

    const score = telemetry.score;
    let verdict = 'Khung hình tốt';
    if (score >= 90) verdict = 'Xuất sắc — Chuẩn tạp chí!';
    else if (score >= 82) verdict = 'Rất đẹp — Bố cục chặt chẽ';
    else if (score >= 70) verdict = 'Khá ổn — Tinh chỉnh nhẹ là hoàn hảo';
    else verdict = 'Cần căn lại góc hoặc dùng AI Cắt tối ưu';

    return { verdict, pros, tips };
  }
}
