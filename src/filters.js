/**
 * Curated live film/color presets inspired by GudoCam & Doka Cam.
 * Applied via CSS filter on viewfinder and baked identically into Canvas on capture.
 */

export const FILM_FILTERS = [
  {
    id: 'original',
    name: 'Gốc',
    desc: 'Màu tự nhiên chuẩn iPhone',
    swatch: 'linear-gradient(135deg, #e5e5ea, #8e8e93)',
    css: 'none',
    recommendedFor: ['all'],
  },
  {
    id: 'fuji-classic',
    name: 'Fuji Film',
    desc: 'Xanh trong, bóng mềm kiểu phim Nhật',
    swatch: 'linear-gradient(135deg, #2d6a6e, #d4a373)',
    css: 'contrast(1.06) saturate(1.12) sepia(0.08) hue-rotate(-4deg)',
    recommendedFor: ['scenery', 'architecture'],
  },
  {
    id: 'kodak-gold',
    name: 'Kodak Gold',
    desc: 'Nắng ấm cổ điển, hợp du lịch & café',
    swatch: 'linear-gradient(135deg, #f59e0b, #b45309)',
    css: 'contrast(1.08) saturate(1.18) sepia(0.18) brightness(1.02)',
    recommendedFor: ['food', 'portrait'],
  },
  {
    id: 'ocean-crisp',
    name: 'Biển Trong',
    desc: 'Trời xanh sâu, cảnh biển & mây nổi khối',
    swatch: 'linear-gradient(135deg, #0ea5e9, #1d4ed8)',
    css: 'contrast(1.10) saturate(1.22) hue-rotate(4deg)',
    recommendedFor: ['scenery'],
  },
  {
    id: 'cinema-urban',
    name: 'Điện ảnh',
    desc: 'Tương phản sâu, phố thị & kiến trúc sang',
    swatch: 'linear-gradient(135deg, #0f766e, #ea580c)',
    css: 'contrast(1.15) saturate(0.94) sepia(0.10) brightness(0.98)',
    recommendedFor: ['architecture'],
  },
  {
    id: 'leica-mono',
    name: 'Leica B&W',
    desc: 'Đen trắng độ tương phản cao, đường nét sắc',
    swatch: 'linear-gradient(135deg, #f8fafc, #18181b)',
    css: 'grayscale(1) contrast(1.24) brightness(1.02)',
    recommendedFor: ['architecture', 'portrait'],
  },
];

export function getFilterById(id) {
  return FILM_FILTERS.find((f) => f.id === id) || FILM_FILTERS[0];
}

export function buildCanvasFilterString(filterId, evBias = 0) {
  const f = getFilterById(filterId);
  const parts = [];
  if (Math.abs(evBias) > 0.01) {
    const bright = Math.max(0.55, Math.min(1.55, 1 + evBias * 0.24));
    parts.push(`brightness(${bright.toFixed(3)})`);
  }
  if (f.css && f.css !== 'none') {
    parts.push(f.css);
  }
  return parts.length ? parts.join(' ') : 'none';
}
