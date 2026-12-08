/**
 * KROMA X — Animated Studio Demo Viewfinder Scenes
 * Lets photographers test Aperture Bokeh, Multi-Frame Long Exposure Light Trails / Silky Water,
 * Film Simulations, White Balance, and 0.5x–3x Focal Zoom even without a live camera feed.
 */

export const DEMO_SCENES = [
  {
    id: 'tokyo-rain',
    name: '東京雨夜光軌',
    shortName: '雨夜光軌',
    baseEV: 8.5,
    hint: '適合測試 2"–4" 慢快門光軌疊加與 ETERNA / Classic Neg.'
  },
  {
    id: 'alpine-falls',
    name: '溪谷晨光瀑布',
    shortName: '晨光瀑布',
    baseEV: 10.2,
    hint: '適合測試 1"–4" 慢快門絲滑水流與 Velvia / PROVIA'
  },
  {
    id: 'kyoto-alley',
    name: '京都午後光影',
    shortName: '京都街拍',
    baseEV: 9.8,
    hint: '適合測試 f/1.4 散景、Classic Chrome 與 ACROS 黑白'
  }
];

export class DemoSceneRenderer {
  constructor() {
    this.startTime = performance.now();
    this.particles = Array.from({ length: 42 }, (_, i) => ({
      seed: i * 13.37,
      x: (i * 0.6180339887) % 1,
      y: (i * 0.3819660113) % 1,
      speed: 0.16 + (i % 7) * 0.045,
      size: 0.6 + (i % 5) * 0.35
    }));
  }

  render(ctx, width, height, sceneId, { aperture = 2.0, zoomFactor = 1.0, tiltDeg = 0 } = {}) {
    const t = (performance.now() - this.startTime) * 0.001;
    // Bokeh blur intensity derived from f-stop (f/1.4 => wide creamy bokeh, f/11 => sharp)
    const bokehFactor = Math.max(0, Math.min(1, (5.6 - aperture) / 4.2));

    ctx.save();
    // Apply optical zoom transform & gentle horizon tilt
    ctx.translate(width * 0.5, height * 0.5);
    const visualScale = zoomFactor < 1 ? 0.86 : 1 + (zoomFactor - 1) * 0.55;
    ctx.scale(visualScale, visualScale);
    if (Math.abs(tiltDeg) > 0.01) {
      ctx.rotate((tiltDeg * Math.PI) / 180);
    }
    ctx.translate(-width * 0.5, -height * 0.5);

    if (sceneId === 'alpine-falls') {
      this.drawAlpineFalls(ctx, width, height, t, bokehFactor);
    } else if (sceneId === 'kyoto-alley') {
      this.drawKyotoAlley(ctx, width, height, t, bokehFactor);
    } else {
      this.drawTokyoRain(ctx, width, height, t, bokehFactor);
    }

    ctx.restore();
  }

  drawTokyoRain(ctx, w, h, t, bokeh) {
    // Deep indigo twilight urban sky
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#09111E');
    sky.addColorStop(0.55, '#162436');
    sky.addColorStop(1, '#2B313F');
    ctx.fillStyle = sky;
    ctx.fillRect(-w * 0.25, -h * 0.25, w * 1.5, h * 1.5);

    // Horizon atmospheric haze
    const haze = ctx.createRadialGradient(w * 0.5, h * 0.56, w * 0.04, w * 0.5, h * 0.56, w * 0.65);
    haze.addColorStop(0, 'rgba(255, 146, 78, 0.32)');
    haze.addColorStop(0.45, 'rgba(62, 168, 178, 0.16)');
    haze.addColorStop(1, 'rgba(10, 15, 25, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, w, h);

    // Cityscape silhouette buildings (left & right perspective)
    const buildings = [
      { x: -0.08, y: 0.05, bw: 0.24, bh: 0.56, c: '#111722' },
      { x: 0.14, y: 0.16, bw: 0.16, bh: 0.45, c: '#161F2D' },
      { x: 0.29, y: 0.28, bw: 0.11, bh: 0.33, c: '#1B2534' },
      { x: 0.61, y: 0.25, bw: 0.12, bh: 0.36, c: '#192231' },
      { x: 0.72, y: 0.12, bw: 0.17, bh: 0.49, c: '#131A26' },
      { x: 0.86, y: 0.02, bw: 0.22, bh: 0.59, c: '#0D131D' }
    ];

    for (const b of buildings) {
      ctx.fillStyle = b.c;
      ctx.fillRect(b.x * w, b.y * h, b.bw * w, b.bh * h);

      // Lit warm office/apartment windows
      const cols = Math.max(2, Math.floor(b.bw * 24));
      const rows = Math.max(4, Math.floor(b.bh * 22));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const hash = Math.sin((b.x * 91 + r * 17 + c * 31)) * 43758.5453;
          if ((hash - Math.floor(hash)) > 0.66) {
            const warm = (r + c) % 3 === 0 ? 'rgba(255, 210, 140, 0.55)' : 'rgba(165, 224, 232, 0.36)';
            ctx.fillStyle = warm;
            ctx.fillRect(
              (b.x + 0.014 + c * ((b.bw - 0.028) / cols)) * w,
              (b.y + 0.02 + r * ((b.bh - 0.06) / rows)) * h,
              w * 0.011,
              h * 0.012
            );
          }
        }
      }
    }

    // Iconic vertical neon signboards
    const signs = [
      { x: 0.19, y: 0.21, sw: 0.048, sh: 0.18, color: '#FF5A36', glow: 'rgba(255,90,54,0.38)' },
      { x: 0.26, y: 0.30, sw: 0.032, sh: 0.13, color: '#39D5C9', glow: 'rgba(57,213,201,0.34)' },
      { x: 0.74, y: 0.19, sw: 0.052, sh: 0.19, color: '#FFAF38', glow: 'rgba(255,175,56,0.38)' },
      { x: 0.67, y: 0.29, sw: 0.036, sh: 0.12, color: '#F04E62', glow: 'rgba(240,78,98,0.35)' }
    ];
    for (const s of signs) {
      const cx = (s.x + s.sw * 0.5) * w;
      const cy = (s.y + s.sh * 0.5) * h;
      const rad = w * (0.09 + bokeh * 0.06);
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      glow.addColorStop(0, s.glow);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

      ctx.fillStyle = s.color;
      ctx.fillRect(s.x * w, s.y * h, s.sw * w, s.sh * h);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect((s.x + 0.008) * w, (s.y + 0.02) * h, (s.sw - 0.016) * w, h * 0.012);
      ctx.fillRect((s.x + 0.008) * w, (s.y + 0.055) * h, (s.sw - 0.016) * w, h * 0.012);
      ctx.fillRect((s.x + 0.008) * w, (s.y + 0.095) * h, (s.sw - 0.016) * w, h * 0.012);
    }

    // Wet reflective asphalt road
    const roadY = h * 0.59;
    const roadGrad = ctx.createLinearGradient(0, roadY, 0, h);
    roadGrad.addColorStop(0, '#1B2029');
    roadGrad.addColorStop(0.45, '#12161E');
    roadGrad.addColorStop(1, '#0B0D12');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(-w * 0.25, roadY, w * 1.5, h * 0.65);

    // Wet specular color streaks reflected from neon signs
    for (const s of signs) {
      const rx = (s.x + s.sw * 0.5) * w;
      const refGrad = ctx.createLinearGradient(0, roadY, 0, h * 0.96);
      refGrad.addColorStop(0, s.glow);
      refGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = refGrad;
      ctx.fillRect(rx - w * 0.035, roadY + 4, w * 0.07, h * 0.36);
    }

    // Perspective crosswalk & lane lines
    ctx.strokeStyle = 'rgba(230, 224, 210, 0.26)';
    ctx.lineWidth = Math.max(1.5, w * 0.003);
    ctx.beginPath();
    ctx.moveTo(w * 0.495, roadY);
    ctx.lineTo(w * 0.34, h);
    ctx.moveTo(w * 0.505, roadY);
    ctx.lineTo(w * 0.66, h);
    ctx.stroke();

    // Animated moving vehicles (headlights & red brake taillights — creates true light trails in Long Exposure!)
    for (let i = 0; i < 6; i++) {
      const phase = ((t * (0.28 + (i % 3) * 0.07) + i * 0.19) % 1);
      const isIncoming = i % 2 === 0;
      const depth = isIncoming ? Math.pow(phase, 1.85) : Math.pow(1 - phase, 1.85);
      const y = roadY + depth * (h - roadY) * 0.92;
      const laneOffset = isIncoming ? -0.02 - depth * 0.24 : 0.02 + depth * 0.24;
      const x = w * (0.5 + laneOffset);
      const spread = (0.012 + depth * 0.055) * w;
      const lampR = Math.max(2.5, (0.006 + depth * 0.022) * w);

      const coreColor = isIncoming ? '#FFF4D6' : '#FF2D42';
      const haloColor = isIncoming ? 'rgba(255, 226, 165, 0.65)' : 'rgba(255, 42, 68, 0.72)';

      // Dual lamps
      for (const side of [-1, 1]) {
        const lx = x + side * spread * 0.5;
        const g = ctx.createRadialGradient(lx, y, 0.5, lx, y, lampR * (2.6 + bokeh * 1.4));
        g.addColorStop(0, coreColor);
        g.addColorStop(0.35, haloColor);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, y, lampR * (2.6 + bokeh * 1.4), 0, Math.PI * 2);
        ctx.fill();

        // Wet reflection directly beneath lamp
        ctx.fillStyle = isIncoming ? 'rgba(255, 224, 160, 0.22)' : 'rgba(255, 45, 70, 0.26)';
        ctx.fillRect(lx - lampR * 0.45, y + lampR * 0.6, lampR * 0.9, lampR * 4.2);
      }
    }

    // Creamy background bokeh orbs responsive to Aperture f/1.4 - f/16
    if (bokeh > 0.05) {
      const orbColors = ['#FFAE52', '#52E0D4', '#FF5C6C', '#FFE6B0', '#7AB4FF'];
      for (let i = 0; i < 14; i++) {
        const ox = ((i * 0.083 + 0.05) % 0.92 + 0.04) * w;
        const oy = (0.28 + ((i * 37) % 28) * 0.01) * h;
        const r = w * (0.008 + bokeh * 0.026 * (0.6 + (i % 3) * 0.25));
        ctx.fillStyle = orbColors[i % orbColors.length];
        ctx.globalAlpha = 0.09 + bokeh * 0.16;
        ctx.beginPath();
        ctx.arc(ox, oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Falling rain streaks
    ctx.strokeStyle = 'rgba(205, 225, 245, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const p of this.particles) {
      const rx = ((p.x + t * 0.04) % 1) * w;
      const ry = ((p.y + t * (1.2 + p.speed)) % 1) * h;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 3, ry + 16 * p.size);
    }
    ctx.stroke();
  }

  drawAlpineFalls(ctx, w, h, t, bokeh) {
    // Golden hour mountain sky
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.58);
    sky.addColorStop(0, '#1D446B');
    sky.addColorStop(0.45, '#5982A0');
    sky.addColorStop(0.82, '#D7A47A');
    sky.addColorStop(1, '#F5CBA0');
    ctx.fillStyle = sky;
    ctx.fillRect(-w * 0.25, -h * 0.25, w * 1.5, h * 1.5);

    // Warm sun glow near mountain saddle
    const sunX = w * 0.68;
    const sunY = h * 0.30;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, w * 0.02, sunX, sunY, w * 0.45);
    sunGlow.addColorStop(0, 'rgba(255, 244, 214, 0.92)');
    sunGlow.addColorStop(0.28, 'rgba(255, 198, 130, 0.45)');
    sunGlow.addColorStop(1, 'rgba(255, 180, 110, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, w, h);

    // Drifting golden clouds
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 0.24 + t * 0.022) % 1.35) - 0.15) * w;
      const cy = (0.14 + (i % 3) * 0.07) * h;
      const cw = w * (0.18 + (i % 3) * 0.06);
      const ch = h * 0.045;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw);
      cg.addColorStop(0, 'rgba(255, 238, 215, 0.46)');
      cg.addColorStop(1, 'rgba(255, 238, 215, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant blue-violet mountain ridge
    ctx.fillStyle = '#334E68';
    ctx.beginPath();
    ctx.moveTo(-w * 0.2, h * 0.62);
    ctx.lineTo(w * 0.16, h * 0.31);
    ctx.lineTo(w * 0.38, h * 0.44);
    ctx.lineTo(w * 0.62, h * 0.26);
    ctx.lineTo(w * 0.88, h * 0.41);
    ctx.lineTo(w * 1.2, h * 0.28);
    ctx.lineTo(w * 1.2, h);
    ctx.lineTo(-w * 0.2, h);
    ctx.closePath();
    ctx.fill();

    // Midground dark pine cliffs framing waterfall
    ctx.fillStyle = '#1E342D';
    ctx.beginPath();
    ctx.moveTo(-w * 0.2, h * 0.46);
    ctx.lineTo(w * 0.39, h * 0.47);
    ctx.lineTo(w * 0.36, h * 0.78);
    ctx.lineTo(-w * 0.2, h * 0.82);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1A2D27';
    ctx.beginPath();
    ctx.moveTo(w * 1.2, h * 0.42);
    ctx.lineTo(w * 0.59, h * 0.47);
    ctx.lineTo(w * 0.63, h * 0.78);
    ctx.lineTo(w * 1.2, h * 0.84);
    ctx.closePath();
    ctx.fill();

    // Cascading waterfall (animated streams that average into silky velvet in slow shutter!)
    const wfLeft = w * 0.39;
    const wfWidth = w * 0.20;
    const wfTop = h * 0.47;
    const wfBot = h * 0.80;

    const baseWater = ctx.createLinearGradient(0, wfTop, 0, wfBot);
    baseWater.addColorStop(0, '#9EC7D8');
    baseWater.addColorStop(0.6, '#C8E6F0');
    baseWater.addColorStop(1, '#E6F5FA');
    ctx.fillStyle = baseWater;
    ctx.fillRect(wfLeft, wfTop, wfWidth, wfBot - wfTop);

    // Animated falling water ribbons & foam droplets
    for (let i = 0; i < 28; i++) {
      const rx = wfLeft + ((i * 0.037 + Math.sin(t * 2 + i) * 0.008) % 0.96) * wfWidth;
      const progress = (t * (0.95 + (i % 5) * 0.22) + i * 0.13) % 1;
      const ry = wfTop + progress * (wfBot - wfTop);
      const segH = h * (0.045 + (i % 4) * 0.02);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.78)' : 'rgba(130, 185, 205, 0.55)';
      ctx.fillRect(rx, ry, Math.max(2, w * 0.007), Math.min(segH, wfBot - ry));
    }

    // Turquoise plunge pool & foreground rocks
    const pool = ctx.createLinearGradient(0, wfBot - 10, 0, h);
    pool.addColorStop(0, '#5A9AA8');
    pool.addColorStop(0.45, '#255863');
    pool.addColorStop(1, '#122E36');
    ctx.fillStyle = pool;
    ctx.fillRect(-w * 0.2, wfBot - 8, w * 1.4, h - wfBot + 40);

    // Shimmering ripples on pool
    for (let i = 0; i < 18; i++) {
      const ry = wfBot + 10 + (i / 18) * (h - wfBot - 14);
      const rx = w * (0.28 + 0.44 * ((Math.sin(t * 1.4 + i * 2.1) + 1) * 0.5));
      ctx.fillStyle = 'rgba(225, 248, 255, 0.25)';
      ctx.fillRect(rx - w * 0.05, ry, w * 0.10, 2);
    }

    // Rising waterfall mist
    const mist = ctx.createRadialGradient(w * 0.49, wfBot, w * 0.02, w * 0.49, wfBot, w * (0.22 + bokeh * 0.06));
    mist.addColorStop(0, 'rgba(244, 251, 255, 0.72)');
    mist.addColorStop(0.55, 'rgba(220, 240, 248, 0.26)');
    mist.addColorStop(1, 'rgba(220, 240, 248, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(w * 0.2, wfBot - h * 0.15, w * 0.6, h * 0.3);

    // Foreground boulders
    ctx.fillStyle = '#1E2421';
    ctx.beginPath();
    ctx.ellipse(w * 0.14, h * 0.92, w * 0.20, h * 0.12, -0.15, 0, Math.PI * 2);
    ctx.ellipse(w * 0.88, h * 0.94, w * 0.22, h * 0.13, 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  drawKyotoAlley(ctx, w, h, t, bokeh) {
    // Late afternoon warm golden sky
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.55);
    sky.addColorStop(0, '#4E7CA6');
    sky.addColorStop(0.55, '#9FB8C9');
    sky.addColorStop(1, '#F2CFA1');
    ctx.fillStyle = sky;
    ctx.fillRect(-w * 0.25, -h * 0.25, w * 1.5, h * 1.5);

    // Pagoda silhouette in sunlit mist at vanishing point
    ctx.fillStyle = '#4A3F3A';
    const px = w * 0.50;
    for (let tier = 0; tier < 4; tier++) {
      const ty = h * (0.22 + tier * 0.065);
      const tw = w * (0.055 + tier * 0.024);
      ctx.beginPath();
      ctx.moveTo(px - tw, ty + h * 0.025);
      ctx.lineTo(px, ty);
      ctx.lineTo(px + tw, ty + h * 0.025);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - tw * 0.55, ty + h * 0.022, tw * 1.1, h * 0.042);
    }

    // Traditional wooden machiya facades (left & right perspective walls)
    ctx.fillStyle = '#3B281E';
    ctx.beginPath();
    ctx.moveTo(-w * 0.1, 0);
    ctx.lineTo(w * 0.34, h * 0.24);
    ctx.lineTo(w * 0.34, h * 0.68);
    ctx.lineTo(-w * 0.1, h * 0.96);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2B1D16';
    ctx.beginPath();
    ctx.moveTo(w * 1.1, 0);
    ctx.lineTo(w * 0.65, h * 0.26);
    ctx.lineTo(w * 0.65, h * 0.68);
    ctx.lineTo(w * 1.1, h * 0.96);
    ctx.closePath();
    ctx.fill();

    // Warm sunlit slats on left facade
    ctx.fillStyle = '#7A4F34';
    for (let i = 0; i < 9; i++) {
      const lx = w * (0.04 + i * 0.032);
      const topY = h * (0.14 + i * 0.018);
      const botY = h * (0.86 - i * 0.022);
      ctx.fillRect(lx, topY, w * 0.011, botY - topY);
    }

    // Cobblestone street
    const street = ctx.createLinearGradient(0, h * 0.64, 0, h);
    street.addColorStop(0, '#9E8D7B');
    street.addColorStop(0.5, '#6C6055');
    street.addColorStop(1, '#3C3631');
    ctx.fillStyle = street;
    ctx.beginPath();
    ctx.moveTo(w * 0.34, h * 0.65);
    ctx.lineTo(w * 0.65, h * 0.65);
    ctx.lineTo(w * 1.1, h);
    ctx.lineTo(-w * 0.1, h);
    ctx.closePath();
    ctx.fill();

    // Diagonal golden sunbeam cutting across the alley
    const beam = ctx.createLinearGradient(w * 0.15, h * 0.45, w * 0.82, h * 0.95);
    beam.addColorStop(0, 'rgba(255, 212, 138, 0.34)');
    beam.addColorStop(0.55, 'rgba(255, 188, 102, 0.16)');
    beam.addColorStop(1, 'rgba(255, 188, 102, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(w * 0.34, h * 0.40);
    ctx.lineTo(w * 0.65, h * 0.56);
    ctx.lineTo(w * 0.95, h);
    ctx.lineTo(w * 0.12, h);
    ctx.closePath();
    ctx.fill();

    // Vermilion red paper lanterns (great color reference for Classic Neg / Velvia!)
    const lanterns = [
      { x: 0.25, y: 0.42, r: 0.042 },
      { x: 0.72, y: 0.45, r: 0.036 },
      { x: 0.32, y: 0.52, r: 0.022 }
    ];
    for (const l of lanterns) {
      const sway = Math.sin(t * 1.4 + l.x * 10) * 3;
      const lx = l.x * w + sway;
      const ly = l.y * h;
      const lr = l.r * w;

      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr * (2.6 + bokeh));
      glow.addColorStop(0, 'rgba(255, 92, 54, 0.55)');
      glow.addColorStop(1, 'rgba(255, 92, 54, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, lr * (2.6 + bokeh), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#D93B2B';
      ctx.beginPath();
      ctx.ellipse(lx, ly, lr * 0.82, lr * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFC670';
      ctx.beginPath();
      ctx.ellipse(lx, ly, lr * 0.38, lr * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting crimson autumn maple leaves (subtle motion)
    for (let i = 0; i < 14; i++) {
      const lx = ((i * 0.09 + t * 0.055 + Math.sin(t + i) * 0.04) % 1.1 - 0.05) * w;
      const ly = ((i * 0.13 + t * 0.09) % 1.05) * h;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(t * 1.2 + i);
      ctx.fillStyle = i % 2 === 0 ? '#C83E2B' : '#E37A32';
      ctx.globalAlpha = bokeh > 0.4 && i < 5 ? 0.45 : 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, w * (0.008 + (bokeh > 0.4 && i < 5 ? 0.007 : 0)), w * 0.0045, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
