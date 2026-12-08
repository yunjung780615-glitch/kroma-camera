/**
 * KROMA X — Fujifilm-Inspired Color Science, Film Simulations & Exposure Tables
 */

export const APERTURE_STOPS = [1.4, 1.8, 2.0, 2.8, 4.0, 5.6, 8.0, 11, 16];

export const SHUTTER_STOPS = [
  { label: '1/4000', seconds: 1 / 4000, longExp: false },
  { label: '1/2000', seconds: 1 / 2000, longExp: false },
  { label: '1/1000', seconds: 1 / 1000, longExp: false },
  { label: '1/500', seconds: 1 / 500, longExp: false },
  { label: '1/250', seconds: 1 / 250, longExp: false },
  { label: '1/125', seconds: 1 / 125, longExp: false },
  { label: '1/60', seconds: 1 / 60, longExp: false },
  { label: '1/30', seconds: 1 / 30, longExp: false },
  { label: '1/15', seconds: 1 / 15, longExp: false },
  { label: '1/8', seconds: 1 / 8, longExp: false },
  { label: '1/4', seconds: 1 / 4, longExp: false },
  { label: '1/2"', seconds: 0.5, longExp: true },
  { label: '1"', seconds: 1, longExp: true },
  { label: '2"', seconds: 2, longExp: true },
  { label: '4"', seconds: 4, longExp: true },
  { label: '8"', seconds: 8, longExp: true },
  { label: '15"', seconds: 15, longExp: true },
  { label: '30"', seconds: 30, longExp: true }
];

export const ISO_STOPS = [
  { label: 'AUTO', value: 0 },
  { label: '100', value: 100 },
  { label: '160', value: 160 },
  { label: '200', value: 200 },
  { label: '400', value: 400 },
  { label: '800', value: 800 },
  { label: '1600', value: 1600 },
  { label: '3200', value: 3200 },
  { label: '6400', value: 6400 },
  { label: '12800', value: 12800 }
];

export const EV_STOPS = [
  -3.0, -2.7, -2.3, -2.0, -1.7, -1.3, -1.0, -0.7, -0.3,
  0.0,
  0.3, 0.7, 1.0, 1.3, 1.7, 2.0, 2.3, 2.7, 3.0
];

export const WB_PRESETS = [
  { id: 'auto', label: 'AWB', name: '自動白平衡', kelvin: 5500 },
  { id: 'daylight', label: '5500K', name: '日光', kelvin: 5500 },
  { id: 'shade', label: '7000K', name: '陰影', kelvin: 7000 },
  { id: 'cloudy', label: '6200K', name: '陰天', kelvin: 6200 },
  { id: 'tungsten', label: '3200K', name: '鎢絲燈', kelvin: 3200 },
  { id: 'fluorescent', label: '4200K', name: '螢光燈', kelvin: 4200 },
  { id: 'custom', label: 'K 手動', name: '色溫 K', kelvin: 5200 }
];

export const ASPECT_RATIOS = [
  { id: '3:2', label: '3:2', desc: '全片幅單眼', ratio: 3 / 2 },
  { id: '4:3', label: '4:3', desc: '中片幅比例', ratio: 4 / 3 },
  { id: '1:1', label: '1:1', desc: '方畫幅', ratio: 1 },
  { id: '16:9', label: '16:9', desc: '電影寬幅', ratio: 16 / 9 },
  { id: '65:24', label: 'XPAN', desc: '65:24 寬景', ratio: 65 / 24 }
];

export const LENS_PRESETS = [
  { id: '0.5x', label: '0.5x', focalEq: 13, zoomFactor: 0.5, name: '超廣角' },
  { id: '1x', label: '1x', focalEq: 26, zoomFactor: 1.0, name: '廣角主鏡' },
  { id: '2x', label: '2x', focalEq: 52, zoomFactor: 2.0, name: '標準定焦' },
  { id: '3x', label: '3x', focalEq: 78, zoomFactor: 3.0, name: '人像望遠' }
];

/**
 * 10 Fujifilm-inspired Film Simulations
 * Parameters define color matrix, saturation, tone curve, split toning (shadow/highlight tint),
 * chrome depth, black lift, and monochrome channel weights.
 */
export const FILM_SIMULATIONS = [
  {
    id: 'provia',
    code: 'STD',
    name: 'PROVIA / 標準',
    shortName: 'PROVIA',
    badgeColor: '#5B8FB9',
    description: '忠實自然、平衡立體感，適合全題材日常創作',
    saturation: 1.04,
    contrast: 1.04,
    blackLift: 0.0,
    highlightRoll: 0.06,
    shadowTint: [0, 0, 2],
    highlightTint: [2, 1, 0],
    matrix: [
      1.03, -0.02, -0.01,
      -0.01, 1.02, -0.01,
      -0.01, -0.01, 1.02
    ],
    mono: false,
    chromeBias: 0.1
  },
  {
    id: 'velvia',
    code: 'V',
    name: 'Velvia / 鮮豔',
    shortName: 'Velvia',
    badgeColor: '#C84B31',
    description: '高飽和、深沉藍綠與濃烈紅調，風景與晨昏首選',
    saturation: 1.42,
    contrast: 1.18,
    blackLift: -0.02,
    highlightRoll: 0.04,
    shadowTint: [-4, 0, 8],
    highlightTint: [6, 2, -4],
    matrix: [
      1.14, -0.09, -0.05,
      -0.05, 1.12, -0.07,
      -0.03, -0.06, 1.12
    ],
    mono: false,
    chromeBias: 0.35
  },
  {
    id: 'astia',
    code: 'S',
    name: 'ASTIA / 柔和',
    shortName: 'ASTIA',
    badgeColor: '#D48C70',
    description: '柔順膚色與溫潤高光過渡，人像與花卉極佳',
    saturation: 1.12,
    contrast: 0.96,
    blackLift: 0.02,
    highlightRoll: 0.14,
    shadowTint: [4, 2, 4],
    highlightTint: [7, 4, 2],
    matrix: [
      1.05, 0.02, -0.03,
      0.01, 1.02, -0.02,
      -0.02, 0.01, 1.04
    ],
    mono: false,
    chromeBias: 0.08
  },
  {
    id: 'classic-chrome',
    code: 'CC',
    name: 'CLASSIC CHROME',
    shortName: 'CL. CHROME',
    badgeColor: '#6D8B89',
    description: '低飽和、硬朗暗部與青灰高光，經典紀實雜誌感',
    saturation: 0.74,
    contrast: 1.15,
    blackLift: 0.025,
    highlightRoll: 0.12,
    shadowTint: [-6, 2, 8],
    highlightTint: [6, 5, -3],
    matrix: [
      1.04, -0.02, -0.06,
      -0.04, 1.02, 0.03,
      -0.05, 0.06, 0.94
    ],
    mono: false,
    chromeBias: 0.42
  },
  {
    id: 'classic-neg',
    code: 'NC',
    name: 'Classic Neg. / 經典負片',
    shortName: 'CLASSIC NEG',
    badgeColor: '#B85D3B',
    description: '青綠暗部、暖琥珀高光與鮮明反差，濃厚 Superia 底片韻味',
    saturation: 0.92,
    contrast: 1.24,
    blackLift: 0.03,
    highlightRoll: 0.10,
    shadowTint: [-14, 7, 10],
    highlightTint: [14, 6, -10],
    matrix: [
      1.12, -0.08, -0.05,
      -0.06, 1.04, 0.04,
      -0.04, 0.08, 0.90
    ],
    mono: false,
    chromeBias: 0.45
  },
  {
    id: 'eterna',
    code: 'E',
    name: 'ETERNA / 電影',
    shortName: 'ETERNA',
    badgeColor: '#4A7C7E',
    description: '低反差寬容度、柔和青灰影調，電影銀幕質感',
    saturation: 0.68,
    contrast: 0.84,
    blackLift: 0.06,
    highlightRoll: 0.22,
    shadowTint: [-7, 4, 9],
    highlightTint: [4, 5, 1],
    matrix: [
      0.96, 0.02, 0.02,
      -0.02, 1.01, 0.03,
      0.01, 0.05, 0.96
    ],
    mono: false,
    chromeBias: 0.18
  },
  {
    id: 'pro-neg-hi',
    code: 'NH',
    name: 'PRO Neg. Hi',
    shortName: 'PRO NEG. Hi',
    badgeColor: '#8E7F73',
    description: '乾淨中性膚色結合俐落微反差，室內人像與街頭皆宜',
    saturation: 0.88,
    contrast: 1.12,
    blackLift: 0.015,
    highlightRoll: 0.10,
    shadowTint: [-2, 1, 4],
    highlightTint: [4, 2, 0],
    matrix: [
      1.02, 0.00, -0.02,
      -0.01, 1.02, -0.01,
      -0.01, 0.02, 0.98
    ],
    mono: false,
    chromeBias: 0.15
  },
  {
    id: 'reala-ace',
    code: 'RA',
    name: 'REALA ACE',
    shortName: 'REALA ACE',
    badgeColor: '#4D7EA8',
    description: '清透真實色彩與硬朗明暗層次，新世代日常萬用模擬',
    saturation: 0.97,
    contrast: 1.16,
    blackLift: 0.01,
    highlightRoll: 0.08,
    shadowTint: [-3, 1, 5],
    highlightTint: [3, 3, 0],
    matrix: [
      1.05, -0.03, -0.02,
      -0.02, 1.04, -0.01,
      -0.02, 0.01, 1.02
    ],
    mono: false,
    chromeBias: 0.26
  },
  {
    id: 'nostalgic-neg',
    code: 'NN',
    name: 'Nostalgic Neg. / 懷舊負片',
    shortName: 'NOSTALGIC NEG',
    badgeColor: '#C98A3D',
    description: '琥珀金高光與濃郁暖調暗部，美國新色彩紀實美學',
    saturation: 1.06,
    contrast: 1.08,
    blackLift: 0.035,
    highlightRoll: 0.13,
    shadowTint: [4, -2, -6],
    highlightTint: [18, 9, -12],
    matrix: [
      1.10, 0.04, -0.08,
      -0.02, 1.02, -0.03,
      -0.06, 0.02, 0.88
    ],
    mono: false,
    chromeBias: 0.30
  },
  {
    id: 'acros',
    code: 'A',
    name: 'ACROS / 銀鹽黑白',
    shortName: 'ACROS+R',
    badgeColor: '#9CA3AF',
    description: '深沉黑階、細膩銀鹽微粒與高光立體感，經典黑白創作',
    saturation: 0,
    contrast: 1.28,
    blackLift: 0.01,
    highlightRoll: 0.08,
    shadowTint: [1, 1, 2],
    highlightTint: [3, 2, 0],
    mono: true,
    // ACROS red-yellow weighted luminance for dramatic skies & luminous skin
    monoWeights: [0.36, 0.54, 0.10],
    chromeBias: 0.0
  }
];

export function getFilmById(id) {
  return FILM_SIMULATIONS.find((f) => f.id === id) || FILM_SIMULATIONS[0];
}

/**
 * Default camera settings state
 */
export const DEFAULT_CAMERA_STATE = {
  exposureMode: 'M', // M | A | S | P
  apertureIndex: 2, // f/2.0
  shutterIndex: 5, // 1/125
  isoIndex: 3, // ISO 200
  evIndex: 9, // 0.0 EV
  wbPreset: 'auto',
  wbKelvin: 5500,
  wbShiftR: 0, // -9..+9 (Red/Cyan)
  wbShiftB: 0, // -9..+9 (Blue/Amber)
  filmId: 'classic-neg',
  recipe: {
    grain: 1, // 0: Off, 1: Weak, 2: Strong
    color: 0, // -4..+4
    highlight: 0, // -2..+4
    shadow: 1, // -2..+4
    clarity: 1, // -4..+4
    colorChrome: 1 // 0: Off, 1: Weak, 2: Strong
  },
  lensId: '1x',
  aspectRatioId: '3:2',
  orientation: 'landscape', // landscape | portrait
  gridMode: 'thirds', // off | thirds | golden | cross
  showHistogram: true,
  showLevel: true,
  timerSeconds: 0, // 0 | 2 | 10
  longExpBlend: 'average', // average | lighten | hybrid
  activeSlot: 'BASE', // BASE | C1 | C2 | C3
  slotModified: false,
  demoSceneId: 'tokyo-rain',
  exifFrame: {
    style: 'classic-white', // classic-white | fuji-dark | gallery-bar | raw
    cameraModel: 'KROMA X-PRO',
    subtitle: 'SUPER-EBC 26mm',
    showFilmBadge: true,
    showExifLine: true,
    showDate: true,
    roundedPhoto: false
  }
};

/**
 * Curated Starter C1–C3 Custom Recipe Banks (editable & persistent)
 */
export const DEFAULT_CUSTOM_SLOTS = {
  C1: {
    name: '京都街拍負片',
    filmId: 'classic-neg',
    wbPreset: 'daylight',
    wbKelvin: 5600,
    wbShiftR: 3,
    wbShiftB: -4,
    recipe: { grain: 1, color: 1, highlight: -1, shadow: 2, clarity: 1, colorChrome: 2 },
    exposureMode: 'A',
    apertureIndex: 2,
    shutterIndex: 4,
    isoIndex: 4,
    evIndex: 10
  },
  C2: {
    name: '東京雨夜電影',
    filmId: 'eterna',
    wbPreset: 'tungsten',
    wbKelvin: 3900,
    wbShiftR: -2,
    wbShiftB: 3,
    recipe: { grain: 1, color: 1, highlight: -1, shadow: 1, clarity: -1, colorChrome: 1 },
    exposureMode: 'M',
    apertureIndex: 0,
    shutterIndex: 13, // 2" slow shutter ready for light trails!
    isoIndex: 2,
    evIndex: 9
  },
  C3: {
    name: '銀鹽紀實黑白',
    filmId: 'acros',
    wbPreset: 'auto',
    wbKelvin: 5500,
    wbShiftR: 0,
    wbShiftB: 0,
    recipe: { grain: 2, color: 0, highlight: 2, shadow: 3, clarity: 2, colorChrome: 0 },
    exposureMode: 'M',
    apertureIndex: 3,
    shutterIndex: 4,
    isoIndex: 5,
    evIndex: 8
  }
};

/**
 * Compute White Balance RGB multipliers from Kelvin & Fuji R/B shift
 */
export function computeWhiteBalanceGains(wbPreset, customKelvin, shiftR = 0, shiftB = 0) {
  const preset = WB_PRESETS.find((w) => w.id === wbPreset);
  const kelvin = wbPreset === 'custom' ? customKelvin : (preset ? preset.kelvin : 5500);

  // Neutral reference = 5500K
  const deltaK = (kelvin - 5500) / 4500; // approx -0.66 to +1.0
  // Higher target Kelvin warms image (compensating cool shade); lower cools image
  let rGain = 1.0 + deltaK * 0.24 + shiftR * 0.022 - shiftB * 0.012;
  let gGain = 1.0 - Math.abs(deltaK) * 0.03 - shiftR * 0.006 - shiftB * 0.005;
  let bGain = 1.0 - deltaK * 0.26 + shiftB * 0.025 - shiftR * 0.010;

  // Normalize average luminance around 1.0
  const avg = (rGain + gGain + bGain) / 3;
  return [rGain / avg, gGain / avg, bGain / avg];
}

/**
 * Compute DSLR exposure brightness multiplier from Aperture, Shutter, ISO, EV & Exposure Mode
 */
export function computeExposureGain(state, sceneBaseEV = 9.0) {
  const aperture = APERTURE_STOPS[state.apertureIndex] || 2.0;
  const shutterObj = SHUTTER_STOPS[state.shutterIndex] || SHUTTER_STOPS[5];
  const isoObj = ISO_STOPS[state.isoIndex] || ISO_STOPS[3];
  const evComp = EV_STOPS[state.evIndex] ?? 0;

  if (state.exposureMode !== 'M') {
    // Auto/Aperture/Shutter priority meters to 0 EV + user EV compensation
    return {
      meterEV: evComp,
      gain: Math.pow(2, evComp * 0.65),
      effectiveISO: isoObj.value || 400
    };
  }

  // Full Manual Mode: calculate EV100 = log2(N^2 / t) - log2(ISO / 100)
  // For slow shutter stacking (>0.25s), clamp simulated brightness gain so preview stays viewable like live-view exposure preview
  const effectiveShutter = Math.min(shutterObj.seconds, 0.5);
  const effectiveISO = isoObj.value || 400;
  const cameraEV = Math.log2((aperture * aperture) / effectiveShutter) - Math.log2(effectiveISO / 100);
  // Positive meterEV means overexposed relative to sceneBaseEV
  const meterEV = Math.max(-3.5, Math.min(3.5, (sceneBaseEV - cameraEV) + evComp));
  const gain = Math.pow(2, Math.max(-2.6, Math.min(2.6, meterEV * 0.55)));
  return { meterEV, gain, effectiveISO };
}

/**
 * Build a fast 256-entry tone curve LUT incorporating film contrast, highlight/shadow tone,
 * black lift, and exposure gain.
 */
export function buildToneLUT(film, recipe, exposureGain) {
  const lut = new Uint8ClampedArray(256);
  const contrast = film.contrast * (1 + (recipe.clarity || 0) * 0.03);
  const hTone = (recipe.highlight || 0) * 0.055; // positive = steeper highlights
  const sTone = (recipe.shadow || 0) * 0.065; // positive = deeper shadows
  const lift = film.blackLift || 0;
  const roll = film.highlightRoll || 0;

  for (let i = 0; i < 256; i++) {
    let x = (i / 255) * exposureGain;

    // Smooth highlight shoulder roll-off (filmic toe & shoulder)
    if (x > 0.72) {
      const over = x - 0.72;
      x = 0.72 + over / (1 + over * (1.2 + roll * 3.5));
    }
    x = Math.max(0, Math.min(1, x));

    // Shadow & Highlight independent curve sculpting
    if (x < 0.5) {
      const t = x / 0.5;
      const shadowPow = Math.max(0.55, 1 + sTone);
      x = 0.5 * Math.pow(t, shadowPow);
    } else {
      const t = (x - 0.5) / 0.5;
      const hiPow = Math.max(0.55, 1 - hTone);
      x = 0.5 + 0.5 * Math.pow(t, hiPow);
    }

    // S-curve contrast around midpoint 0.5
    x = (x - 0.5) * contrast + 0.5;

    // Filmic black lift
    x = lift + x * (1 - lift);

    lut[i] = Math.max(0, Math.min(255, Math.round(x * 255)));
  }
  return lut;
}

/**
 * Process an ImageData buffer in-place using the active Fujifilm Film Simulation & Recipe.
 * Fast enough for real-time viewfinder rendering and accurate for full-resolution exports.
 */
export function applyFilmSimulationToImageData(imageData, state, options = {}) {
  const {
    exposureGain = 1.0,
    effectiveISO = 200,
    applyGrain = true,
    applyVignette = true,
    aperture = 2.0,
    frameSeed = 1
  } = options;

  const film = getFilmById(state.filmId);
  const recipe = state.recipe || DEFAULT_CAMERA_STATE.recipe;
  const data = imageData.data;
  const width = imageData.width;
  const height = imageData.height;

  const [wbR, wbG, wbB] = computeWhiteBalanceGains(
    state.wbPreset,
    state.wbKelvin,
    state.wbShiftR,
    state.wbShiftB
  );

  const toneLUT = buildToneLUT(film, recipe, exposureGain);
  const sat = film.mono ? 0 : Math.max(0, film.saturation + (recipe.color || 0) * 0.11);
  const chromeStrength = (film.chromeBias || 0) + (recipe.colorChrome || 0) * 0.16;
  const m = film.matrix || [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const st = film.shadowTint || [0, 0, 0];
  const ht = film.highlightTint || [0, 0, 0];
  const monoW = film.monoWeights || [0.3, 0.59, 0.11];

  // Film grain + high ISO noise strength
  const grainLevel = applyGrain ? (recipe.grain || 0) : 0;
  const isoNoise = effectiveISO > 800 ? Math.min(18, ((Math.log2(effectiveISO / 800)) * 4.5)) : 0;
  const totalGrain = grainLevel * 7.5 + isoNoise;

  // Optical lens vignette stronger at wide apertures (f/1.4 - f/2.0)
  const vignetteStrength = applyVignette
    ? Math.max(0.06, Math.min(0.42, (3.2 / aperture) * 0.16))
    : 0;

  const cx = width * 0.5;
  const cy = height * 0.5;
  const invMaxDistSq = 1 / (cx * cx + cy * cy);

  // Fast deterministic PRNG for organic film grain
  let seed = (frameSeed * 1664525 + 1013904223) | 0;

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    const dySq = dy * dy;
    const rowOffset = y * width * 4;

    for (let x = 0; x < width; x++) {
      const idx = rowOffset + x * 4;

      // 1. White balance gains
      let r = data[idx] * wbR;
      let g = data[idx + 1] * wbG;
      let b = data[idx + 2] * wbB;

      // 2. Tone curve LUT (exposure + contrast + highlight/shadow + filmic shoulder)
      r = toneLUT[r > 255 ? 255 : (r < 0 ? 0 : r | 0)];
      g = toneLUT[g > 255 ? 255 : (g < 0 ? 0 : g | 0)];
      b = toneLUT[b > 255 ? 255 : (b < 0 ? 0 : b | 0)];

      if (film.mono) {
        let luma = r * monoW[0] + g * monoW[1] + b * monoW[2];
        const t = luma / 255;
        r = luma + st[0] * (1 - t) + ht[0] * t;
        g = luma + st[1] * (1 - t) + ht[1] * t;
        b = luma + st[2] * (1 - t) + ht[2] * t;
      } else {
        // 3. Color Matrix transform (Fuji color science)
        let nr = r * m[0] + g * m[1] + b * m[2];
        let ng = r * m[3] + g * m[4] + b * m[5];
        let nb = r * m[6] + g * m[7] + b * m[8];

        // 4. Saturation & Color Chrome Effect (deepens rich chromatic pixels)
        const luma = nr * 0.299 + ng * 0.587 + nb * 0.114;
        if (sat !== 1.0) {
          nr = luma + (nr - luma) * sat;
          ng = luma + (ng - luma) * sat;
          nb = luma + (nb - luma) * sat;
        }

        if (chromeStrength > 0.01) {
          const maxC = nr > ng ? (nr > nb ? nr : nb) : (ng > nb ? ng : nb);
          const minC = nr < ng ? (nr < nb ? nr : nb) : (ng < nb ? ng : nb);
          const chroma = (maxC - minC) / 255;
          if (chroma > 0.15) {
            const darken = 1 - (chroma - 0.15) * chromeStrength * 0.28;
            nr *= darken;
            ng *= darken;
            nb *= darken;
          }
        }

        // 5. Split-toning (shadow cyan/teal & highlight amber warmth)
        const t = Math.max(0, Math.min(1, luma / 255));
        const shadowW = (1 - t) * (1 - t);
        const hiW = t * t;
        r = nr + st[0] * shadowW + ht[0] * hiW;
        g = ng + st[1] * shadowW + ht[1] * hiW;
        b = nb + st[2] * shadowW + ht[2] * hiW;
      }

      // 6. Optical wide-aperture vignette
      if (vignetteStrength > 0) {
        const dx = x - cx;
        const distNorm = (dx * dx + dySq) * invMaxDistSq;
        const vig = 1 - distNorm * distNorm * vignetteStrength;
        r *= vig;
        g *= vig;
        b *= vig;
      }

      // 7. Organic luminance grain (peaks in midtones like real silver halide)
      if (totalGrain > 0.5) {
        seed = (seed * 1664525 + 1013904223) | 0;
        const noise = (((seed >>> 16) & 0xFF) / 127.5 - 1.0) * totalGrain;
        r += noise;
        g += noise;
        b += noise;
      }

      data[idx] = r > 255 ? 255 : (r < 0 ? 0 : r);
      data[idx + 1] = g > 255 ? 255 : (g < 0 ? 0 : g);
      data[idx + 2] = b > 255 ? 255 : (b < 0 ? 0 : b);
    }
  }
}
