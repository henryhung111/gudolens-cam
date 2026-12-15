/**
 * Interactive Live Demo Scene Renderer
 * Used automatically on desktops without a camera or when testing without granting camera access,
 * allowing users to test live AI horizon/subject tracking, zoom, EV, filters, and Smart Crop.
 */

export const DEMO_SCENES = [
  { id: 'sunset-coast', label: 'Biển Hoàng Hôn' },
  { id: 'mountain-travel', label: 'Núi & Du Lịch' },
  { id: 'street-leading', label: 'Phố Đường Dẫn' },
  { id: 'cafe-table', label: 'Quán Café' },
];

export class DemoScenePlayer {
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = 960;
    this.canvas.height = 1280;
    this.ctx = canvas.getContext('2d');
    this.sceneIndex = 0;
    this.customImage = null;
  }

  setCustomImage(img) {
    this.customImage = img;
  }

  nextScene() {
    this.customImage = null;
    this.sceneIndex = (this.sceneIndex + 1) % DEMO_SCENES.length;
    return DEMO_SCENES[this.sceneIndex];
  }

  getCurrentSceneLabel() {
    if (this.customImage) return 'Ảnh tải lên';
    return DEMO_SCENES[this.sceneIndex].label;
  }

  render(timeMs, zoom = 1) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    // Apply smooth digital zoom around center
    if (zoom > 1) {
      ctx.translate(W / 2, H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-W / 2, -H / 2);
    }

    if (this.customImage) {
      const img = this.customImage;
      const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.restore();
      return;
    }

    const driftX = Math.sin(timeMs / 2400) * 28;
    const driftY = Math.cos(timeMs / 3100) * 16;
    const sceneId = DEMO_SCENES[this.sceneIndex].id;

    if (sceneId === 'sunset-coast') {
      this._drawSunsetCoast(ctx, W, H, driftX, driftY);
    } else if (sceneId === 'mountain-travel') {
      this._drawMountainTravel(ctx, W, H, driftX, driftY);
    } else if (sceneId === 'street-leading') {
      this._drawStreetLeading(ctx, W, H, driftX, driftY);
    } else {
      this._drawCafeTable(ctx, W, H, driftX, driftY);
    }
    ctx.restore();
  }

  _drawSunsetCoast(ctx, W, H, dx, dy) {
    const horizonY = H * 0.65 + dy;
    // Rich golden-hour sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#0f2747');
    sky.addColorStop(0.45, '#2b5876');
    sky.addColorStop(0.78, '#d97757');
    sky.addColorStop(1, '#f6bd60');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizonY + 4);

    // Sun near golden intersection
    const sunX = W * 0.62 + dx;
    const sunY = horizonY - 88;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 210);
    sunGlow.addColorStop(0, '#fff7d6');
    sunGlow.addColorStop(0.25, 'rgba(255, 200, 100, 0.85)');
    sunGlow.addColorStop(1, 'rgba(255, 140, 66, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 210, 0, Math.PI * 2);
    ctx.fill();

    // Soft clouds
    ctx.fillStyle = 'rgba(255, 232, 204, 0.25)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(W * (0.2 + i * 0.22) + dx * 0.6, H * (0.22 + (i % 2) * 0.08), 160, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant headland silhouette
    ctx.fillStyle = '#1b263b';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(W * 0.22, horizonY - 78);
    ctx.lineTo(W * 0.42, horizonY - 22);
    ctx.lineTo(W * 0.50, horizonY);
    ctx.closePath();
    ctx.fill();

    // Ocean water
    const sea = ctx.createLinearGradient(0, horizonY, 0, H);
    sea.addColorStop(0, '#1e3a5f');
    sea.addColorStop(0.45, '#132a44');
    sea.addColorStop(1, '#091524');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // Shimmer reflection path
    ctx.fillStyle = 'rgba(255, 210, 125, 0.36)';
    for (let i = 0; i < 16; i++) {
      const ry = horizonY + 12 + i * 24;
      const rw = 40 + i * 11;
      ctx.fillRect(sunX - rw / 2, ry, rw, 5);
    }

    // Sailboat focal point near bottom-right rule-of-thirds
    const bx = W * 0.65 + dx * 0.9;
    const by = horizonY + 54;
    ctx.fillStyle = '#0d1b2a';
    ctx.beginPath();
    ctx.moveTo(bx - 55, by);
    ctx.lineTo(bx + 55, by);
    ctx.lineTo(bx + 36, by + 22);
    ctx.lineTo(bx - 38, by + 22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.moveTo(bx - 4, by - 4);
    ctx.lineTo(bx - 4, by - 140);
    ctx.lineTo(bx + 52, by - 10);
    ctx.closePath();
    ctx.fill();
  }

  _drawStreetLeading(ctx, W, H, dx, dy) {
    const vpX = W * 0.5 + dx * 0.6;
    const vpY = H * 0.44 + dy * 0.5;

    // Warm late-afternoon urban sky
    const sky = ctx.createLinearGradient(0, 0, 0, vpY + 80);
    sky.addColorStop(0, '#3a6073');
    sky.addColorStop(1, '#d8e2dc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Left & right converging facades
    ctx.fillStyle = '#2b2d42';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(vpX - 40, vpY - 40);
    ctx.lineTo(vpX - 40, vpY + 20); ctx.lineTo(0, H * 0.85);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#3d405b';
    ctx.beginPath();
    ctx.moveTo(W, 0); ctx.lineTo(vpX + 40, vpY - 40);
    ctx.lineTo(vpX + 40, vpY + 20); ctx.lineTo(W, H * 0.85);
    ctx.closePath(); ctx.fill();

    // Converging sidewalk/promenade
    ctx.fillStyle = '#484a54';
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(W, H);
    ctx.lineTo(vpX + 48, vpY + 20); ctx.lineTo(vpX - 48, vpY + 20);
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(255, 224, 150, 0.72)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(W * 0.14, H); ctx.lineTo(vpX - 24, vpY + 20);
    ctx.moveTo(W * 0.86, H); ctx.lineTo(vpX + 24, vpY + 20);
    ctx.stroke();

    // Warm street lamps
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 4; i++) {
      const t = 0.25 + i * 0.18;
      ctx.beginPath();
      ctx.arc(W * (1 - t) * 0.16 + vpX * t, H * (1 - t) * 0.22 + vpY * t, 14 - i * 2, 0, Math.PI * 2);
      ctx.arc(W * (1 - t) * 0.84 + vpX * t, H * (1 - t) * 0.22 + vpY * t, 14 - i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawMountainTravel(ctx, W, H, dx, dy) {
    const horizonY = H * 0.36 + dy;
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 100);
    sky.addColorStop(0, '#1d4e89');
    sky.addColorStop(1, '#9bd1e5');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Layered mountains
    ctx.fillStyle = '#2d4a5c';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.65);
    ctx.lineTo(W * 0.25 + dx * 0.4, horizonY - 50);
    ctx.lineTo(W * 0.58 + dx * 0.4, horizonY + 35);
    ctx.lineTo(W * 0.86 + dx * 0.4, horizonY - 95);
    ctx.lineTo(W, horizonY + 40);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Foreground meadow & leading trail
    ctx.fillStyle = '#284b36';
    ctx.fillRect(0, H * 0.56 + dy * 0.5, W, H * 0.45);
    ctx.fillStyle = '#c2a878';
    ctx.beginPath();
    ctx.moveTo(W * 0.12, H);
    ctx.lineTo(W * 0.88, H);
    ctx.lineTo(W * 0.53 + dx * 0.6, H * 0.56 + dy * 0.5);
    ctx.lineTo(W * 0.47 + dx * 0.6, H * 0.56 + dy * 0.5);
    ctx.closePath();
    ctx.fill();

    // Small traveler figure at lower center
    const tx = W * 0.5 + dx * 0.8;
    const ty = H * 0.76 + dy * 0.4;
    ctx.fillStyle = '#ff595e';
    ctx.fillRect(tx - 18, ty - 48, 36, 56);
    ctx.fillStyle = '#1b1b1f';
    ctx.beginPath();
    ctx.arc(tx, ty - 68, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(tx - 14, ty + 8, 10, 44);
    ctx.fillRect(tx + 4, ty + 8, 10, 44);
  }

  _drawCafeTable(ctx, W, H, dx, dy) {
    // Warm wooden café table background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#3e2723');
    bg.addColorStop(0.5, '#5d4037');
    bg.addColorStop(1, '#2c1b18');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Table edge converging lines
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.86); ctx.lineTo(W * 0.5, H * 0.18);
    ctx.moveTo(W, H * 0.86); ctx.lineTo(W * 0.5, H * 0.18);
    ctx.stroke();

    // Hero latte cup
    const cx = W * 0.48 + dx;
    const cy = H * 0.54 + dy;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx + 16, cy + 20, 128, 118, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f5f0e6';
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8d5524';
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.fill();

    // Latte art heart
    ctx.fillStyle = '#f7ede2';
    ctx.beginPath();
    ctx.arc(cx - 18, cy - 12, 24, 0, Math.PI * 2);
    ctx.arc(cx + 18, cy - 12, 24, 0, Math.PI * 2);
    ctx.moveTo(cx - 40, cy - 2);
    ctx.lineTo(cx, cy + 44);
    ctx.lineTo(cx + 40, cy - 2);
    ctx.fill();
  }

  _drawStreetLeading(ctx, W, H, dx, dy) {
    const vpX = W * 0.5 + dx * 0.6;
    const vpY = H * 0.44 + dy * 0.5;

    // Warm late-afternoon urban sky
    const sky = ctx.createLinearGradient(0, 0, 0, vpY + 80);
    sky.addColorStop(0, '#3a6073');
    sky.addColorStop(1, '#d8e2dc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Left & right converging facades
    ctx.fillStyle = '#2b2d42';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(vpX - 40, vpY - 40);
    ctx.lineTo(vpX - 40, vpY + 20); ctx.lineTo(0, H * 0.85);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#3d405b';
    ctx.beginPath();
    ctx.moveTo(W, 0); ctx.lineTo(vpX + 40, vpY - 40);
    ctx.lineTo(vpX + 40, vpY + 20); ctx.lineTo(W, H * 0.85);
    ctx.closePath(); ctx.fill();

    // Converging sidewalk/promenade
    ctx.fillStyle = '#484a54';
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(W, H);
    ctx.lineTo(vpX + 48, vpY + 20); ctx.lineTo(vpX - 48, vpY + 20);
    ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(255, 224, 150, 0.72)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(W * 0.14, H); ctx.lineTo(vpX - 24, vpY + 20);
    ctx.moveTo(W * 0.86, H); ctx.lineTo(vpX + 24, vpY + 20);
    ctx.stroke();

    // Warm street lamps
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 4; i++) {
      const t = 0.25 + i * 0.18;
      ctx.beginPath();
      ctx.arc(W * (1 - t) * 0.16 + vpX * t, H * (1 - t) * 0.22 + vpY * t, 14 - i * 2, 0, Math.PI * 2);
      ctx.arc(W * (1 - t) * 0.84 + vpX * t, H * (1 - t) * 0.22 + vpY * t, 14 - i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
