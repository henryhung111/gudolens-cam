/**
 * GudoLens High-DPI AR Overlay Renderer
 * Draws GudoCam-style orange framing guides, yellow subject placement boxes,
 * emerald-green perfect-lock state, directional coaching arrows, golden spiral,
 * portrait silhouettes, and gyroscope horizon/flat-lay level indicators.
 */

const COLORS = {
  orange: '#FF9F0A',
  yellow: '#FFD60A',
  emerald: '#30D158',
  red: '#FF453A',
  cyan: '#64D2FF',
  grid: 'rgba(255, 255, 255, 0.24)',
};

export function renderArOverlay(canvas, telemetry, options = {}) {
  const {
    opacity = 0.92,
    gyro = { active: false, rollDeg: 0, beta: 0, gamma: 0 },
    focusPoint = null,
    timeMs = 0,
  } = options;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = canvas.clientWidth;
  const cssH = canvas.clientHeight;
  if (!cssW || !cssH) return;

  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }

  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  const guide = telemetry?.activeGuide;
  const isPerfect = Boolean(telemetry?.isPerfect);
  const accentColor = isPerfect ? COLORS.emerald : COLORS.orange;
  const boxColor = isPerfect ? COLORS.emerald : COLORS.yellow;

  ctx.globalAlpha = opacity;

  // 1. Guide Lines (grid + accent framing lines)
  if (guide?.lines) {
    for (const ln of guide.lines) {
      ctx.beginPath();
      ctx.moveTo(ln.x1 * cssW, ln.y1 * cssH);
      ctx.lineTo(ln.x2 * cssW, ln.y2 * cssH);
      if (ln.style === 'accent') {
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = isPerfect ? 2.2 : 1.8;
        ctx.setLineDash([7, 5]);
      } else {
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.setLineDash([]);
      }
      ctx.stroke();

      if (ln.label) {
        ctx.save();
        ctx.setLineDash([]);
        ctx.font = '600 10px -apple-system, BlinkMacSystemFont, sans-serif';
        const lx = ln.x1 === ln.x2 ? ln.x1 * cssW + 6 : 12;
        const ly = ln.y1 === ln.y2 ? ln.y1 * cssH - 6 : Math.min(cssH - 20, ln.y1 * cssH + 16);
        const tw = ctx.measureText(ln.label).width;
        ctx.fillStyle = 'rgba(0,0,0,0.52)';
        _roundRect(ctx, lx - 5, ly - 10, tw + 10, 15, 5);
        ctx.fill();
        ctx.fillStyle = accentColor;
        ctx.fillText(ln.label, lx, ly + 1);
        ctx.restore();
      }
    }
    ctx.setLineDash([]);
  }

  // 2. Optional Golden Spiral curve
  if (guide?.goldenSpiral) {
    _drawGoldenSpiral(ctx, cssW, cssH, accentColor);
  }

  // 3. Optional Subtle Portrait / Pose Silhouette Guide (aligned inside target box if present)
  if (guide?.silhouette) {
    _drawPortraitSilhouette(
      ctx,
      cssW,
      cssH,
      guide.silhouette,
      boxColor,
      guide.targetBoxes?.[0] || null,
      guide.lookDir || 'left'
    );
  }

  // 4. Target Placement Boxes (GudoCam signature yellow glowing bracket boxes)
  if (guide?.targetBoxes) {
    const pulse = isPerfect ? 1 + Math.sin(timeMs / 240) * 0.015 : 1;
    for (const tb of guide.targetBoxes) {
      const bx = tb.x * cssW;
      const by = tb.y * cssH;
      const bw = tb.w * cssW;
      const bh = tb.h * cssH;
      const cx = bx + bw / 2;
      const cy = by + bh / 2;
      const pw = bw * pulse;
      const ph = bh * pulse;
      const px = cx - pw / 2;
      const py = cy - ph / 2;

      // Subtle tinted fill
      ctx.fillStyle = isPerfect
        ? 'rgba(48, 209, 88, 0.11)'
        : tb.kind === 'zone'
          ? 'rgba(255, 214, 10, 0.07)'
          : 'rgba(255, 214, 10, 0.10)';
      _roundRect(ctx, px, py, pw, ph, 12);
      ctx.fill();

      // Dashed perimeter
      ctx.save();
      ctx.strokeStyle = boxColor;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 5]);
      ctx.globalAlpha = opacity * 0.65;
      _roundRect(ctx, px, py, pw, ph, 12);
      ctx.stroke();
      ctx.restore();

      // Crisp corner L-brackets
      _drawCornerBrackets(ctx, px, py, pw, ph, 18, boxColor, isPerfect ? 3.2 : 2.6);

      // Pill label inside top of target box
      if (tb.label) {
        ctx.save();
        ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
        const tw = ctx.measureText(tb.label).width;
        const pillW = tw + 14;
        const pillX = Math.max(8, Math.min(cssW - pillW - 8, cx - pillW / 2));
        const pillY = Math.max(8, py + 8);
        ctx.fillStyle = isPerfect ? 'rgba(48, 209, 88, 0.90)' : 'rgba(0, 0, 0, 0.62)';
        _roundRect(ctx, pillX, pillY, pillW, 20, 10);
        ctx.fill();
        ctx.fillStyle = isPerfect ? '#051b0c' : boxColor;
        ctx.fillText(tb.label, pillX + 7, pillY + 13.5);
        ctx.restore();
      }
    }
  }

  // 5. Golden Power Points
  if (guide?.points) {
    for (const pt of guide.points) {
      const x = pt.x * cssW;
      const y = pt.y * cssH;
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = boxColor;
      ctx.fill();
    }
  }

  // 6. Live AI Detected Subject Box + Guiding Arrow to Target Zone (skip generic scenery saliency in pose-scout)
  if (telemetry?.subject && !(telemetry?.scoutActive && !telemetry?.hasPerson && telemetry.subject.cls === 'focal')) {
    const s = telemetry.subject;
    const sx = s.x * cssW;
    const sy = s.y * cssH;
    const sw = s.w * cssW;
    const sh = s.h * cssH;
    const scx = sx + sw / 2;
    const scy = sy + sh / 2;

    // Subtle tracking corner ticks for detected subject
    _drawCornerBrackets(ctx, sx, sy, sw, sh, 12, isPerfect ? COLORS.emerald : COLORS.cyan, 2);

    // Subject center dot
    ctx.beginPath();
    ctx.arc(scx, scy, 4, 0, Math.PI * 2);
    ctx.fillStyle = isPerfect ? COLORS.emerald : COLORS.cyan;
    ctx.fill();

    // Subject pill badge
    const tagText = `${s.labelVi}${s.cls !== 'focal' ? ` ${Math.round(s.score * 100)}%` : ''}`;
    ctx.save();
    ctx.font = '600 10px -apple-system, BlinkMacSystemFont, sans-serif';
    const tw = ctx.measureText(tagText).width;
    const tx = Math.max(8, Math.min(cssW - tw - 18, sx));
    const ty = Math.max(22, sy - 6);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
    _roundRect(ctx, tx, ty - 14, tw + 12, 17, 6);
    ctx.fill();
    ctx.fillStyle = isPerfect ? COLORS.emerald : COLORS.cyan;
    ctx.fillText(tagText, tx + 6, ty - 2);
    ctx.restore();

    // Directional Guiding Arrow from subject center -> target box center
    const primaryBox = guide?.targetBoxes?.[0];
    if (primaryBox && !isPerfect && primaryBox.kind !== 'zone') {
      const tcx = (primaryBox.x + primaryBox.w / 2) * cssW;
      const tcy = (primaryBox.y + primaryBox.h / 2) * cssH;
      const distPx = Math.hypot(tcx - scx, tcy - scy);
      if (distPx > 26) {
        _drawArrow(ctx, scx, scy, tcx, tcy, COLORS.yellow);
      }
    }
  }

  // 7. Detected Visual Horizon Line (for Scenery guides)
  if (telemetry?.horizonY && guide?.targetHorizonY) {
    const hy = telemetry.horizonY * cssH;
    const err = Math.abs(telemetry.horizonY - guide.targetHorizonY);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cssW * 0.14, hy);
    ctx.lineTo(cssW * 0.86, hy);
    ctx.strokeStyle = err < 0.06 ? COLORS.emerald : 'rgba(100, 210, 255, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // 8. Gyroscope Horizon Leveler (Normal Roll OR Top-Down 90° Bullseye)
  if (gyro?.active) {
    ctx.globalAlpha = 0.95;
    if (guide?.pitchMode === 'topdown') {
      _drawFlatLayBullseye(ctx, cssW / 2, cssH / 2, gyro.gamma || 0, gyro.beta || 0);
    } else {
      _drawHorizonLevelBar(ctx, cssW / 2, cssH / 2, gyro.rollDeg || 0);
    }
  }

  // 9. Tap-to-Focus Reticle Animation
  if (focusPoint && timeMs - focusPoint.at < 1400) {
    const age = (timeMs - focusPoint.at) / 1400;
    const scale = age < 0.18 ? 1.35 - (age / 0.18) * 0.35 : 1;
    const alpha = age > 0.72 ? 1 - (age - 0.72) / 0.28 : 1;
    const size = 62 * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 1.8;
    _roundRect(ctx, focusPoint.x - size / 2, focusPoint.y - size / 2, size, size, 8);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function _drawCornerBrackets(ctx, x, y, w, h, len, color, lineWidth = 2.5) {
  const L = Math.min(len, w / 3, h / 3);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + L); ctx.lineTo(x, y); ctx.lineTo(x + L, y);
  // Top-right
  ctx.moveTo(x + w - L, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + L);
  // Bottom-left
  ctx.moveTo(x, y + h - L); ctx.lineTo(x, y + h); ctx.lineTo(x + L, y + h);
  // Bottom-right
  ctx.moveTo(x + w - L, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - L);
  ctx.stroke();
  ctx.restore();
}

function _drawArrow(ctx, x1, y1, x2, y2, color) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const padStart = 10;
  const padEnd = 10;
  const sx = x1 + Math.cos(angle) * padStart;
  const sy = y1 + Math.sin(angle) * padStart;
  const ex = x2 - Math.cos(angle) * padEnd;
  const ey = y2 - Math.sin(angle) * padEnd;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  const head = 10;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - head * Math.cos(angle - Math.PI / 6), ey - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(ex - head * Math.cos(angle + Math.PI / 6), ey - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function _drawHorizonLevelBar(ctx, cx, cy, rollDeg) {
  const absRoll = Math.abs(rollDeg);
  const isLevel = absRoll <= 1.2;
  const color = isLevel ? COLORS.emerald : absRoll <= 4 ? COLORS.yellow : COLORS.red;

  ctx.save();
  // Fixed center reference ticks
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 58, cy); ctx.lineTo(cx - 42, cy);
  ctx.moveTo(cx + 42, cy); ctx.lineTo(cx + 58, cy);
  ctx.stroke();

  // Rotating artificial horizon bar
  ctx.translate(cx, cy);
  ctx.rotate((-rollDeg * Math.PI) / 180);
  ctx.strokeStyle = color;
  ctx.lineWidth = isLevel ? 2.8 : 2.2;
  ctx.beginPath();
  ctx.moveTo(-36, 0);
  ctx.lineTo(36, 0);
  ctx.stroke();
  ctx.restore();

  // Degree readout badge
  const degTxt = `${rollDeg >= 0 ? '+' : ''}${rollDeg.toFixed(1)}°`;
  ctx.save();
  ctx.font = '700 10px -apple-system, BlinkMacSystemFont, sans-serif';
  const tw = ctx.measureText(degTxt).width;
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  _roundRect(ctx, cx - tw / 2 - 6, cy + 12, tw + 12, 16, 8);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(degTxt, cx - tw / 2, cy + 23.5);
  ctx.restore();
}

function _drawFlatLayBullseye(ctx, cx, cy, gamma, beta) {
  const dist = Math.hypot(gamma, beta);
  const isFlat = dist <= 3.5;
  const color = isFlat ? COLORS.emerald : COLORS.yellow;
  const dx = Math.max(-44, Math.min(44, gamma * 2.2));
  const dy = Math.max(-44, Math.min(44, beta * 2.2));

  ctx.save();
  // Fixed outer reticle
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy); ctx.lineTo(cx + 12, cy);
  ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy + 12);
  ctx.stroke();

  // Live floating tilt crosshair
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx + dx, cy + dy, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + dx - 8, cy + dy); ctx.lineTo(cx + dx + 8, cy + dy);
  ctx.moveTo(cx + dx, cy + dy - 8); ctx.lineTo(cx + dx, cy + dy + 8);
  ctx.stroke();
  ctx.restore();
}

function _drawGoldenSpiral(ctx, w, h, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha *= 0.65;
  ctx.beginPath();
  const cx = w * 0.618;
  const cy = h * 0.382;
  const maxR = Math.hypot(w * 0.618, h * 0.618);
  for (let i = 0; i <= 110; i++) {
    const t = (i / 110) * Math.PI * 3.2;
    const r = maxR * Math.exp(-0.30635 * (Math.PI * 3.2 - t));
    const x = cx + Math.cos(t + Math.PI * 0.7) * r;
    const y = cy + Math.sin(t + Math.PI * 0.7) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function _drawPortraitSilhouette(ctx, w, h, kind, color, box = null, lookDir = 'left') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([5, 4]);
  ctx.globalAlpha *= 0.72;

  const bx = box ? box.x * w : w * 0.25;
  const by = box ? box.y * h : h * 0.16;
  const bw = box ? box.w * w : w * 0.50;
  const bh = box ? box.h * h : h * 0.76;
  const cx = bx + bw * 0.5;
  const dir = lookDir === 'right' ? 1 : lookDir === 'left' ? -1 : 0;

  if (kind === 'full-center') {
    ctx.beginPath();
    ctx.arc(cx, h * 0.33, Math.min(w, h) * 0.055, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.12, h * 0.44);
    ctx.quadraticCurveTo(cx, h * 0.39, cx + w * 0.12, h * 0.44);
    ctx.lineTo(cx + w * 0.09, h * 0.90);
    ctx.moveTo(cx - w * 0.12, h * 0.44);
    ctx.lineTo(cx - w * 0.09, h * 0.90);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (kind === 'half-body' || kind === 'thirds-portrait') {
    const headY = kind === 'half-body' ? h * 0.28 : h * 0.30;
    const r = Math.min(w, h) * (kind === 'half-body' ? 0.105 : 0.085);
    ctx.beginPath();
    ctx.arc(cx, headY, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.26, h * 0.90);
    ctx.quadraticCurveTo(cx - w * 0.24, headY + r * 1.45, cx, headY + r * 1.3);
    ctx.quadraticCurveTo(cx + w * 0.24, headY + r * 1.45, cx + w * 0.26, h * 0.90);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Pose silhouettes scaled neatly inside placement box (bx, by, bw, bh)
  const headR = Math.min(bw * 0.17, bh * 0.09);
  const headY = by + bh * 0.19;
  const shoulderY = headY + headR * 1.45;
  const hipY = by + bh * 0.56;
  const footY = by + bh * 0.94;
  const headCx = cx + dir * bw * 0.03;

  // Head circle + gaze direction tick
  ctx.beginPath();
  ctx.arc(headCx, headY, headR, 0, Math.PI * 2);
  ctx.stroke();

  if (dir !== 0) {
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(headCx + dir * (headR + 3), headY);
    ctx.lineTo(headCx + dir * (headR + 13), headY - 2);
    ctx.stroke();
    ctx.setLineDash([5, 4]);
  }

  if (kind === 'sit-cafe') {
    // Seated 3/4 pose: tilted shoulders, bent knees, arm raised near table
    const lean = (dir || 1) * bw * 0.08;
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.18, shoulderY);
    ctx.lineTo(cx + bw * 0.18, shoulderY);
    ctx.lineTo(cx + lean * 0.4 + bw * 0.13, hipY + bh * 0.06);
    ctx.lineTo(cx - bw * 0.14, hipY + bh * 0.06);
    ctx.closePath();
    ctx.stroke();
    // Raised forearm + lap legs
    ctx.beginPath();
    ctx.moveTo(cx + dir * bw * 0.15, shoulderY + 4);
    ctx.lineTo(cx + dir * bw * 0.28, shoulderY + bh * 0.18);
    ctx.lineTo(cx + dir * bw * 0.18, headY + headR * 0.8);
    ctx.moveTo(cx, hipY + bh * 0.06);
    ctx.lineTo(cx + (dir || 1) * bw * 0.24, hipY + bh * 0.14);
    ctx.lineTo(cx + (dir || 1) * bw * 0.20, footY - bh * 0.06);
    ctx.stroke();
  } else if (kind === 'walking') {
    // Dynamic mid-stride walking figure
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.18, shoulderY);
    ctx.lineTo(cx + bw * 0.18, shoulderY);
    ctx.lineTo(cx + bw * 0.12, hipY);
    ctx.lineTo(cx - bw * 0.12, hipY);
    ctx.closePath();
    ctx.stroke();
    // Stride legs & swinging arms
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.07, hipY);
    ctx.lineTo(cx - bw * 0.22, footY);
    ctx.moveTo(cx + bw * 0.07, hipY);
    ctx.lineTo(cx + bw * 0.24, footY - bh * 0.03);
    ctx.moveTo(cx - bw * 0.18, shoulderY);
    ctx.lineTo(cx - bw * 0.28, hipY - bh * 0.02);
    ctx.moveTo(cx + bw * 0.18, shoulderY);
    ctx.lineTo(cx + bw * 0.27, shoulderY + bh * 0.18);
    ctx.stroke();
  } else if (kind === 'lean-rail') {
    // Slight diagonal lean with crossed ankles
    const leanShift = (dir || -1) * bw * 0.09;
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.17 - leanShift, shoulderY);
    ctx.lineTo(cx + bw * 0.17 - leanShift, shoulderY);
    ctx.lineTo(cx + bw * 0.12, hipY);
    ctx.lineTo(cx - bw * 0.12, hipY);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.06, hipY);
    ctx.lineTo(cx - bw * 0.03, footY);
    ctx.moveTo(cx + bw * 0.06, hipY);
    ctx.lineTo(cx - bw * 0.10, footY - bh * 0.03);
    ctx.moveTo(cx + (dir || -1) * bw * 0.17 - leanShift, shoulderY);
    ctx.lineTo(cx + (dir || -1) * bw * 0.28, hipY - bh * 0.04);
    ctx.stroke();
  } else if (kind === 'look-back') {
    // Back/3-quarter view with curved waist and hand relaxed
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.18, shoulderY);
    ctx.quadraticCurveTo(cx, shoulderY - 5, cx + bw * 0.18, shoulderY);
    ctx.lineTo(cx + bw * 0.11, hipY);
    ctx.lineTo(cx - bw * 0.11, hipY);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.07, hipY);
    ctx.lineTo(cx - bw * 0.11, footY);
    ctx.moveTo(cx + bw * 0.07, hipY);
    ctx.lineTo(cx + bw * 0.14, footY - bh * 0.02);
    ctx.stroke();
  } else {
    // 'three-quarter' or 'center-confident'
    const shHalf = kind === 'center-confident' ? bw * 0.20 : bw * 0.16;
    ctx.beginPath();
    ctx.moveTo(cx - shHalf, shoulderY);
    ctx.quadraticCurveTo(cx, shoulderY - 4, cx + shHalf, shoulderY);
    ctx.lineTo(cx + bw * 0.12, hipY);
    ctx.lineTo(cx - bw * 0.12, hipY);
    ctx.closePath();
    ctx.stroke();
    // Legs + relaxed hand-in-pocket hint
    ctx.beginPath();
    ctx.moveTo(cx - bw * 0.07, hipY);
    ctx.lineTo(cx - bw * 0.09, footY);
    ctx.moveTo(cx + bw * 0.07, hipY);
    ctx.lineTo(cx + bw * 0.14, footY - bh * 0.02);
    ctx.moveTo(cx + (dir || 1) * shHalf, shoulderY);
    ctx.lineTo(cx + (dir || 1) * (shHalf + bw * 0.06), shoulderY + bh * 0.16);
    ctx.lineTo(cx + (dir || 1) * bw * 0.10, hipY - bh * 0.02);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Render an uploaded scenery photo with the recommended Model Standing Box & Pose Silhouette overlaid.
 */
export function renderPosePlanPreviewUrl(origCanvas, modelPlan, telemetry) {
  const c = document.createElement('canvas');
  c.width = origCanvas.width;
  c.height = origCanvas.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(origCanvas, 0, 0);

  const w = c.width;
  const h = c.height;
  const scale = Math.max(1, Math.min(w, h) / 480);

  // Subtle rule-of-thirds grid
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = Math.max(1, scale * 0.9);
  for (const r of [0.333, 0.667]) {
    ctx.beginPath(); ctx.moveTo(w * r, 0); ctx.lineTo(w * r, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, h * r); ctx.lineTo(w, h * r); ctx.stroke();
  }

  if (telemetry?.horizonY) {
    ctx.strokeStyle = 'rgba(100, 210, 255, 0.8)';
    ctx.lineWidth = Math.max(1.5, scale * 1.3);
    ctx.setLineDash([6 * scale, 5 * scale]);
    ctx.beginPath();
    ctx.moveTo(w * 0.08, telemetry.horizonY * h);
    ctx.lineTo(w * 0.92, telemetry.horizonY * h);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const tb = modelPlan?.placementBox;
  if (tb) {
    const bx = tb.x * w;
    const by = tb.y * h;
    const bw = tb.w * w;
    const bh = tb.h * h;

    ctx.fillStyle = 'rgba(255, 214, 10, 0.13)';
    _roundRect(ctx, bx, by, bw, bh, 12 * scale);
    ctx.fill();

    ctx.strokeStyle = '#FFD60A';
    ctx.lineWidth = Math.max(2, scale * 1.8);
    ctx.setLineDash([7 * scale, 5 * scale]);
    _roundRect(ctx, bx, by, bw, bh, 12 * scale);
    ctx.stroke();
    ctx.setLineDash([]);

    _drawCornerBrackets(ctx, bx, by, bw, bh, 22 * scale, '#FFD60A', Math.max(3, scale * 2.5));
    _drawPortraitSilhouette(ctx, w, h, modelPlan.selectedPose.silhouette, '#FFD60A', tb, modelPlan.lookDir);

    // Label pill
    const lbl = `${tb.label} · ${modelPlan.selectedPose.shortLabel}`;
    ctx.font = `700 ${Math.round(12 * scale)}px -apple-system, BlinkMacSystemFont, sans-serif`;
    const tw = ctx.measureText(lbl).width;
    const px = Math.max(8 * scale, Math.min(w - tw - 22 * scale, bx + bw / 2 - tw / 2 - 8 * scale));
    const py = Math.max(10 * scale, by + 8 * scale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
    _roundRect(ctx, px, py, tw + 16 * scale, 22 * scale, 10 * scale);
    ctx.fill();
    ctx.fillStyle = '#FFD60A';
    ctx.fillText(lbl, px + 8 * scale, py + 15 * scale);
  }

  ctx.restore();
  return c.toDataURL('image/jpeg', 0.93);
}

function _roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Generate compact GudoCam-style SVG preview diagram for each guide card in the Catalog.
 */
export function renderGuideMiniSvg(guide) {
  const W = 120;
  const H = 90;
  const linesSvg = (guide.lines || [])
    .map((ln) => {
      const stroke = ln.style === 'accent' ? '#FF9F0A' : 'rgba(255,255,255,0.22)';
      const sw = ln.style === 'accent' ? 1.8 : 0.9;
      const dash = ln.style === 'accent' ? 'stroke-dasharray="4 3"' : '';
      return `<line x1="${(ln.x1 * W).toFixed(1)}" y1="${(ln.y1 * H).toFixed(1)}" x2="${(ln.x2 * W).toFixed(1)}" y2="${(ln.y2 * H).toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" ${dash} />`;
    })
    .join('');

  const boxesSvg = (guide.targetBoxes || [])
    .map(
      (b) =>
        `<rect x="${(b.x * W).toFixed(1)}" y="${(b.y * H).toFixed(1)}" width="${(b.w * W).toFixed(1)}" height="${(b.h * H).toFixed(1)}" rx="5" fill="rgba(255,214,10,0.16)" stroke="#FFD60A" stroke-width="1.6" stroke-dasharray="4 2" />`
    )
    .join('');

  const ptsSvg = (guide.points || [])
    .map((p) => `<circle cx="${(p.x * W).toFixed(1)}" cy="${(p.y * H).toFixed(1)}" r="3.2" fill="#FFD60A" />`)
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="guide-svg" aria-hidden="true">${linesSvg}${boxesSvg}${ptsSvg}</svg>`;
}
