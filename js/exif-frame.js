/**
 * KROMA X — Film White-Border & Darkroom EXIF Frame Composer & Exporter
 */

import { getFilmById } from './film-recipes.js';

export const FRAME_STYLES = [
  { id: 'classic-white', name: '經典白邊相框', desc: '藝廊四邊留白＋底片標籤' },
  { id: 'gallery-bar', name: '極簡白底資訊列', desc: 'Leica / 富士風格底部條' },
  { id: 'fuji-dark', name: '暗房底片黑邊', desc: '35mm 片基齒孔與琥珀印字' },
  { id: 'raw', name: '無邊框原圖', desc: '原始高解析度直接匯出' }
];

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function formatDate(ts) {
  const d = new Date(ts || Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}.${m}.${day}  ${hh}:${mm}`;
}

/**
 * Render the photo with the selected EXIF border style onto a Canvas and return it.
 */
export async function composeExifFrameCanvas(photoRecord, frameOptions) {
  const img = await loadImage(photoRecord.dataUrl);
  const pw = img.naturalWidth || photoRecord.width || 1200;
  const ph = img.naturalHeight || photoRecord.height || 800;

  const opts = {
    style: 'classic-white',
    cameraModel: 'KROMA X-PRO',
    subtitle: '',
    showFilmBadge: true,
    showExifLine: true,
    showDate: true,
    roundedPhoto: false,
    ...frameOptions
  };

  const exif = photoRecord.exif || {};
  const film = getFilmById(exif.filmId);
  const exifTokens = [
    `${exif.focalEq || 26}mm`,
    `f/${exif.aperture || '2.0'}`,
    `${exif.shutter || '1/125'}s`,
    `ISO ${exif.iso || '200'}`
  ];
  if (exif.longExpFrames > 1) {
    exifTokens.push(`${exif.longExpFrames}F STACK`);
  }
  const exifText = exifTokens.join('   ');
  const dateText = formatDate(photoRecord.createdAt);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // 1. Frameless Raw
  if (opts.style === 'raw') {
    canvas.width = pw;
    canvas.height = ph;
    ctx.drawImage(img, 0, 0, pw, ph);
    return canvas;
  }

  const baseUnit = Math.min(pw, ph);

  // 2. Classic White Polaroid / Gallery Frame
  if (opts.style === 'classic-white') {
    const sidePad = Math.round(baseUnit * 0.065);
    const topPad = Math.round(baseUnit * 0.065);
    const bottomPad = Math.round(baseUnit * 0.215);

    canvas.width = pw + sidePad * 2;
    canvas.height = ph + topPad + bottomPad;

    // Warm archival gallery paper white
    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle matte drop shadow beneath print
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
    ctx.shadowBlur = Math.round(baseUnit * 0.018);
    ctx.shadowOffsetY = Math.round(baseUnit * 0.004);
    if (opts.roundedPhoto) {
      drawRoundedRectPath(ctx, sidePad, topPad, pw, ph, Math.round(baseUnit * 0.014));
      ctx.clip();
    }
    ctx.drawImage(img, sidePad, topPad, pw, ph);
    ctx.restore();

    // Hairline bevel around image
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
    ctx.lineWidth = Math.max(1, Math.round(baseUnit * 0.0015));
    ctx.strokeRect(sidePad, topPad, pw, ph);

    const footerTop = topPad + ph;
    const cx = canvas.width * 0.5;
    const titleSize = Math.round(baseUnit * 0.033);
    const subSize = Math.round(baseUnit * 0.022);
    const metaSize = Math.round(baseUnit * 0.020);

    // Camera model & Film simulation badge centered
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const row1Y = footerTop + bottomPad * 0.36;

    ctx.fillStyle = '#141518';
    ctx.font = `700 ${titleSize}px "Inter", "Noto Sans TC", -apple-system, sans-serif`;
    const modelStr = (opts.cameraModel || 'KROMA X-PRO').toUpperCase();
    ctx.fillText(modelStr, cx, row1Y);

    if (opts.showFilmBadge) {
      const badgeLabel = `${film.code} · ${film.shortName}`;
      ctx.font = `600 ${Math.round(subSize * 0.88)}px "JetBrains Mono", ui-monospace, monospace`;
      const badgeW = ctx.measureText(badgeLabel).width + baseUnit * 0.042;
      const badgeH = Math.round(baseUnit * 0.036);
      const badgeY = footerTop + bottomPad * 0.57;

      drawRoundedRectPath(ctx, cx - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, badgeH * 0.32);
      ctx.fillStyle = '#17191D';
      ctx.fill();

      // Tiny accent dot
      ctx.fillStyle = film.badgeColor || '#E87722';
      ctx.beginPath();
      ctx.arc(cx - badgeW / 2 + badgeH * 0.44, badgeY, badgeH * 0.16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F3F0EA';
      ctx.fillText(badgeLabel, cx + badgeH * 0.14, badgeY + 0.5);
    }

    if (opts.showExifLine) {
      ctx.fillStyle = '#52565F';
      ctx.font = `500 ${metaSize}px "JetBrains Mono", ui-monospace, monospace`;
      const row3Y = footerTop + bottomPad * (opts.showFilmBadge ? 0.78 : 0.64);
      const line = opts.showDate ? `${exifText}   |   ${dateText}` : exifText;
      ctx.fillText(line, cx, row3Y);
    }

    return canvas;
  }

  // 3. Minimalist Bottom Bar (Leica / Fuji Gallery Strip)
  if (opts.style === 'gallery-bar') {
    const barH = Math.round(baseUnit * 0.145);
    const edgePad = Math.round(baseUnit * 0.045);

    canvas.width = pw;
    canvas.height = ph + barH;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, pw, ph);

    const midY = ph + barH * 0.5;
    const titleSize = Math.round(baseUnit * 0.032);
    const metaSize = Math.round(baseUnit * 0.022);
    const smallSize = Math.round(baseUnit * 0.018);

    // Left: Camera Model + Film Recipe
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#121316';
    ctx.font = `700 ${titleSize}px "Inter", -apple-system, sans-serif`;
    ctx.fillText((opts.cameraModel || 'KROMA X-PRO').toUpperCase(), edgePad, midY - barH * 0.14);

    if (opts.showFilmBadge) {
      ctx.fillStyle = '#6D727D';
      ctx.font = `600 ${smallSize}px "JetBrains Mono", ui-monospace, monospace`;
      const subStr = opts.subtitle
        ? `${film.shortName} · ${opts.subtitle}`
        : `FILM SIMULATION / ${film.shortName}`;
      ctx.fillText(subStr, edgePad, midY + barH * 0.19);
    }

    // Center-right subtle vertical divider + amber dot
    const rightX = pw - edgePad;
    ctx.textAlign = 'right';

    if (opts.showExifLine) {
      ctx.fillStyle = '#181A1F';
      ctx.font = `600 ${metaSize}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.fillText(exifText, rightX, midY - barH * 0.13);
    }

    if (opts.showDate) {
      ctx.fillStyle = '#858B96';
      ctx.font = `500 ${smallSize}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.fillText(dateText, rightX, midY + barH * 0.19);
    }

    return canvas;
  }

  // 4. Fuji Darkroom 35mm Film Border
  const sidePad = Math.round(baseUnit * 0.055);
  const topPad = Math.round(baseUnit * 0.085);
  const bottomPad = Math.round(baseUnit * 0.145);

  canvas.width = pw + sidePad * 2;
  canvas.height = ph + topPad + bottomPad;

  ctx.fillStyle = '#0C0D0F';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle 35mm sprocket perforations along top & bottom edges
  const holeW = Math.round(baseUnit * 0.032);
  const holeH = Math.round(baseUnit * 0.020);
  const holeStep = Math.round(baseUnit * 0.064);
  ctx.fillStyle = '#1B1D22';
  for (let x = sidePad; x < canvas.width - sidePad - holeW; x += holeStep) {
    drawRoundedRectPath(ctx, x, Math.round(topPad * 0.28), holeW, holeH, 4);
    ctx.fill();
  }

  // Top amber film-stock edge code
  const edgeFont = Math.round(baseUnit * 0.018);
  ctx.font = `600 ${edgeFont}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.fillStyle = '#D9822B';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`▲  KROMA ${film.code} 400`, sidePad, topPad * 0.78);
  ctx.textAlign = 'right';
  ctx.fillText(`FRAME ${String(exif.frameNumber || 36).padStart(2, '0')}A`, canvas.width - sidePad, topPad * 0.78);

  // Main photo
  ctx.drawImage(img, sidePad, topPad, pw, ph);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = Math.max(1, Math.round(baseUnit * 0.0015));
  ctx.strokeRect(sidePad, topPad, pw, ph);

  // Bottom darkroom EXIF legend
  const botMid = topPad + ph + bottomPad * 0.52;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F2EFE9';
  ctx.font = `700 ${Math.round(baseUnit * 0.028)}px "Inter", sans-serif`;
  ctx.fillText((opts.cameraModel || 'KROMA X-PRO').toUpperCase(), sidePad, botMid - bottomPad * 0.14);

  if (opts.showFilmBadge) {
    ctx.fillStyle = '#E87722';
    ctx.font = `600 ${Math.round(baseUnit * 0.018)}px "JetBrains Mono", monospace`;
    ctx.fillText(`${film.name}`, sidePad, botMid + bottomPad * 0.2);
  }

  ctx.textAlign = 'right';
  if (opts.showExifLine) {
    ctx.fillStyle = '#E6E2D8';
    ctx.font = `500 ${Math.round(baseUnit * 0.020)}px "JetBrains Mono", monospace`;
    ctx.fillText(exifText, canvas.width - sidePad, botMid - bottomPad * 0.13);
  }
  if (opts.showDate) {
    ctx.fillStyle = '#7E8491';
    ctx.font = `500 ${Math.round(baseUnit * 0.017)}px "JetBrains Mono", monospace`;
    ctx.fillText(dateText, canvas.width - sidePad, botMid + bottomPad * 0.2);
  }

  return canvas;
}

/**
 * Trigger high-resolution download or native mobile Web Share.
 */
export async function exportFramedPhoto(photoRecord, frameOptions, { format = 'jpeg', share = false } = {}) {
  const canvas = await composeExifFrameCanvas(photoRecord, frameOptions);
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = format === 'png' ? 'png' : 'jpg';
  const filmCode = getFilmById(photoRecord.exif?.filmId).code;
  const filename = `KROMA_${filmCode}_${photoRecord.id.slice(-6)}.${ext}`;

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, 0.95));

  if (share && navigator.share && blob) {
    const file = new File([blob], filename, { type: mime });
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `KROMA X · ${filmCode}`,
          text: `${photoRecord.exif?.focalEq || 26}mm f/${photoRecord.exif?.aperture || 2.0} ${photoRecord.exif?.shutter || '1/125'}s ISO ${photoRecord.exif?.iso || 200}`
        });
        return { shared: true, filename };
      } catch (err) {
        if (err?.name === 'AbortError') return { shared: false, cancelled: true };
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { downloaded: true, filename };
}
