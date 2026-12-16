/**
 * The carved-tile painters of the browser build's js/render/materials.js,
 * unchanged (symbol hues and the Okabe–Ito palettes, the twelve glyphs, the
 * corner notches, the rounded-rect path): native/render.ts paints them on
 * OffscreenCanvas (starhermit:canvas) into the tile face and bump textures.
 */
// Per-symbol hues chosen for perceptual separation after ACES tone mapping.
const SYMBOL_COLORS_DEFAULT = {
  leaf: '#3e7a46',
  drop: '#3a6ea8',
  moon: '#7a6ac8',
  sun: '#c8862a',
  bloom: '#c85a8a',
  peak: '#6a7a8a',
  wave: '#3a9a9a',
  fan: '#c85a4a',
  stone: '#8a7a5a',
  crane: '#b04a3a',
  koi: '#d07a3a',
  lantern: '#a84a6a',
};

// Okabe–Ito derived variants for common color-vision deficiencies.
const SYMBOL_COLORS_CB = {
  deuteranopia: {
    leaf: '#0072b2', drop: '#56b4e9', moon: '#cc79a7', sun: '#e69f00', bloom: '#f0e442',
    peak: '#999999', wave: '#009e73', fan: '#d55e00', stone: '#7a6a4a', crane: '#882255',
    koi: '#44aa99', lantern: '#aa4499',
  },
  protanopia: {
    leaf: '#0072b2', drop: '#56b4e9', moon: '#cc79a7', sun: '#e69f00', bloom: '#f0e442',
    peak: '#999999', wave: '#009e73', fan: '#d55e00', stone: '#7a6a4a', crane: '#332288',
    koi: '#44aa99', lantern: '#aa4499',
  },
  tritanopia: {
    leaf: '#009e73', drop: '#0072b2', moon: '#cc79a7', sun: '#e69f00', bloom: '#f0e442',
    peak: '#999999', wave: '#44aa99', fan: '#d55e00', stone: '#7a6a4a', crane: '#882255',
    koi: '#ddcc77', lantern: '#aa4499',
  },
};

export function symbolColor(symId, palette = 'default') {
  const table = palette === 'default' ? SYMBOL_COLORS_DEFAULT : SYMBOL_COLORS_CB[palette] ?? SYMBOL_COLORS_DEFAULT;
  return table[symId] ?? '#666666';
}

const T = 256;

// Coordinates in a square centered on the tile face. Strong silhouettes and
// different interior marks keep the sets distinguishable in small trays.
const ROTATING_GLYPHS = {
  shell: { lines: [[25,68,12,46,24,26,49,20,76,26,89,45,75,68,63,81,37,81,25,68], [49,78,31,34], [49,78,49,29], [49,78,68,34]] },
  anchor: { rings: [[50,22,9,9]], lines: [[50,31,50,81], [33,47,67,47], [17,60,22,73,35,80,50,83,67,80,80,72,84,60], [9,67,17,60,25,62], [76,62,84,60,91,67]] },
  gull: { fill: [[9,39,24,35,38,39,49,48,64,38,80,33,92,40,80,44,61,53,51,66,38,54,24,44]] },
  sail: { fill: [[51,12,51,65,17,65], [60,27,81,65,60,65], [12,75,89,75,73,87,27,87]] },
  pearl: { rings: [[50,50,28,28]], dots: [[57,44,9,9], [42,56,4,4]] },
  coral: { lines: [[45,86,45,29], [45,70,27,59,19,38], [45,62,63,48,65,20], [62,51,79,45,85,30], [27,60,14,62], [45,48,34,34,35,19]], dots: [[45,86,10,5]] },
  compass: { rings: [[50,50,34,34]], fill: [[61,25,65,61,38,76,34,41]], dots: [[50,50,5,5]] },
  buoy: { lines: [[24,76,76,76], [32,65,36,44,64,44,68,65,32,65], [44,43,44,28,56,28,56,43]], dots: [[50,19,6,6], [16,85,6,3], [84,85,6,3]] },
  starfish: { fill: [[50,14,60,37,86,40,68,58,73,85,50,73,26,85,31,58,13,40,40,37]] },
  tidepool: { rings: [[50,53,37,24], [50,53,21,12]], dots: [[50,53,5,4]] },
  kelp: { lines: [[47,84,39,66,47,49,38,34,42,17], [51,84,59,66,52,48,62,34,61,23], [43,71,28,62,20,44], [57,72,73,61,79,44], [32,87,69,87]] },
  paddle: { fill: [[22,85,13,78,43,47,46,32,66,13,86,33,67,54,52,57]] },
  fern: { lines: [[29,85,55,20], [40,64,24,50], [39,65,64,62], [45,52,32,34], [45,52,71,46], [49,41,43,24], [51,40,72,30]] },
  orchid: { dots: [[50,29,11,18], [29,44,17,10], [71,44,17,10], [36,67,12,17], [64,67,12,17]], rings: [[50,49,8,8]] },
  beetle: { rings: [[50,56,21,28]], lines: [[50,43,50,82], [29,51,18,45], [28,62,15,63], [35,76,22,84], [71,51,82,45], [72,62,85,63], [65,76,78,84], [41,30,36,18], [59,30,64,18]], dots: [[50,31,10,6]] },
  seed: { fill: [[16,69,19,48,35,30,67,21,81,34,81,54,65,71,43,79]], lines: [[30,74,63,48,82,23]] },
  fig: { fill: [[48,14,59,18,67,33,77,53,78,68,67,82,50,86,32,82,21,68,24,51,37,33]], lines: [[48,14,48,9]] },
  moth: { fill: [[47,42,23,24,11,27,16,51,30,61,18,73,34,83,47,67], [53,42,77,24,89,27,84,51,70,61,82,73,66,83,53,67]], lines: [[50,45,50,73], [50,44,41,29], [50,44,59,29]] },
  vine: { lines: [[14,74,27,58,40,54,56,63,68,60,78,46,74,32,59,26,51,33,52,43,59,45]], fill: [[26,57,15,40,14,27,31,33,37,47], [61,64,72,79,85,83,84,69,74,60]] },
  mushroom: { fill: [[14,51,21,34,33,23,50,18,67,23,79,34,86,51,75,57,25,57], [44,63,56,63,62,82,57,87,43,87,38,82]] },
  frog: { rings: [[50,56,31,23]], dots: [[30,39,11,12], [70,39,11,12]], lines: [[34,60,43,65,57,65,66,60], [29,74,19,81,28,84], [71,74,81,81,72,84]] },
  cacao: { rings: [[50,52,19,34]], lines: [[42,27,37,45,40,65,49,79], [56,24,62,43,60,64,51,80], [52,18,62,12]] },
  feather: { lines: [[23,82,69,34], [30,73,27,56,43,36,72,19,81,25,79,48,65,68,47,75], [40,63,38,49], [49,54,65,56]] },
  pineapple: { rings: [[50,61,22,25]], lines: [[46,37,33,19,49,26,50,13,56,26,70,19,55,37], [34,49,62,74], [41,42,69,65], [33,64,58,43], [40,77,66,52]] },
};

function drawRotatingGlyph(ctx, glyph) {
  ctx.translate(19, 19);
  ctx.scale(2.18, 2.18);
  ctx.lineWidth = 5;
  for (const line of glyph.lines ?? []) {
    ctx.beginPath();
    ctx.moveTo(line[0], line[1]);
    for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i], line[i + 1]);
    ctx.stroke();
  }
  for (const polygon of glyph.fill ?? []) {
    ctx.beginPath();
    ctx.moveTo(polygon[0], polygon[1]);
    for (let i = 2; i < polygon.length; i += 2) ctx.lineTo(polygon[i], polygon[i + 1]);
    ctx.closePath();
    ctx.fill();
  }
  for (const [x, y, rx, ry] of glyph.rings ?? []) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const [x, y, rx, ry] of glyph.dots ?? []) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draw the carved glyph for a symbol into a 2D context (normalized 0..1 box). */
export function drawSymbolGlyph(ctx, symId, { ink = '#33231a', accent = null, x = 0, y = 0, s = T } = {}) {
  const u = s / 256; // unit
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const col = accent ?? ink;
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 14;

  switch (symId) {
    case 'leaf': {
      ctx.beginPath();
      ctx.moveTo(60, 200);
      ctx.quadraticCurveTo(40, 90, 190, 60);
      ctx.quadraticCurveTo(210, 190, 90, 205);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ink === col ? '#f3e3c8' : ink;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(70, 190);
      ctx.quadraticCurveTo(120, 130, 180, 75);
      ctx.stroke();
      break;
    }
    case 'drop': {
      ctx.beginPath();
      ctx.moveTo(128, 45);
      ctx.quadraticCurveTo(190, 130, 190, 165);
      ctx.quadraticCurveTo(190, 220, 128, 220);
      ctx.quadraticCurveTo(66, 220, 66, 165);
      ctx.quadraticCurveTo(66, 130, 128, 45);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(105, 160, 18, 30, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'moon': {
      ctx.beginPath();
      ctx.arc(140, 128, 82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f3e3c8';
      ctx.beginPath();
      ctx.arc(168, 108, 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(176, 76, 12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sun': {
      ctx.beginPath();
      ctx.arc(128, 128, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 16;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(a) * 74, 128 + Math.sin(a) * 74);
        ctx.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100);
        ctx.stroke();
      }
      break;
    }
    case 'bloom': {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.ellipse(128 + Math.cos(a) * 52, 128 + Math.sin(a) * 52, 34, 26, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f3e3c8';
      ctx.beginPath();
      ctx.arc(128, 128, 18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'peak': {
      ctx.beginPath();
      ctx.moveTo(30, 200);
      ctx.lineTo(105, 70);
      ctx.lineTo(150, 160);
      ctx.lineTo(180, 100);
      ctx.lineTo(230, 200);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f3e3c8';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(105, 70);
      ctx.lineTo(120, 105);
      ctx.lineTo(96, 118);
      ctx.stroke();
      break;
    }
    case 'wave': {
      ctx.lineWidth = 18;
      for (let r = 0; r < 3; r++) {
        const yy = 85 + r * 45;
        ctx.beginPath();
        ctx.moveTo(35, yy);
        ctx.quadraticCurveTo(75, yy - 34, 115, yy);
        ctx.quadraticCurveTo(155, yy + 34, 195, yy);
        ctx.stroke();
      }
      break;
    }
    case 'fan': {
      ctx.beginPath();
      ctx.moveTo(128, 210);
      ctx.arc(128, 210, 140, -Math.PI * 0.82, -Math.PI * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f3e3c8';
      ctx.lineWidth = 7;
      for (let i = -2; i <= 2; i++) {
        const a = -Math.PI / 2 + i * 0.28;
        ctx.beginPath();
        ctx.moveTo(128, 210);
        ctx.lineTo(128 + Math.cos(a) * 130, 210 + Math.sin(a) * 130);
        ctx.stroke();
      }
      break;
    }
    case 'stone': {
      ctx.beginPath();
      ctx.ellipse(128, 180, 80, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(128, 128, 58, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(128, 86, 36, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'crane': {
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(45, 170);
      ctx.quadraticCurveTo(90, 110, 128, 150);
      ctx.quadraticCurveTo(166, 110, 211, 170);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(128, 150);
      ctx.quadraticCurveTo(140, 100, 180, 70);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(188, 64, 10, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'koi': {
      ctx.beginPath();
      ctx.ellipse(120, 128, 70, 40, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(180, 100);
      ctx.lineTo(225, 75);
      ctx.lineTo(215, 125);
      ctx.lineTo(225, 175);
      ctx.lineTo(180, 150);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f3e3c8';
      ctx.beginPath();
      ctx.arc(95, 118, 9, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lantern': {
      ctx.beginPath();
      ctx.ellipse(128, 135, 62, 75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f3e3c8';
      ctx.lineWidth = 7;
      for (const dx of [-30, 0, 30]) {
        ctx.beginPath();
        ctx.moveTo(128 + dx, 65);
        ctx.quadraticCurveTo(128 + dx * 1.35, 135, 128 + dx, 205);
        ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.fillRect(108, 42, 40, 16);
      ctx.fillRect(108, 200, 40, 16);
      break;
    }
    default: {
      const glyph = ROTATING_GLYPHS[symId];
      if (glyph) drawRotatingGlyph(ctx, glyph);
    }
  }
  ctx.restore();
}

/** Unique corner-notch pattern per symbol — shape coding independent of hue. */
function drawNotches(ctx, symIndex, color) {
  ctx.fillStyle = color;
  const n = (symIndex % 4) + 1;
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.arc(26 + i * 22, 26, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export { drawNotches, roundRectPath };
