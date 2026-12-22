// Regenerate crisp eliteZ PWA PNG icons with zero external dependencies.
// Usage: npm run generate:icons
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.resolve('frontend', 'public', 'icons');
fs.mkdirSync(OUT_DIR, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y += 1) {
    raw[y * (1 + width * 4)] = 0;
    rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function inRoundedRect(x, y, cx, cy, halfW, halfH, r) {
  const dx = Math.max(Math.abs(x - cx) - halfW + r, 0);
  const dy = Math.max(Math.abs(y - cy) - halfH + r, 0);
  return dx * dx + dy * dy <= r * r;
}

function inPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function renderIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = size / 512;
  const pad = maskable ? 0 : 28 * s;
  const radius = maskable ? 0 : 108 * s;
  const innerPad = maskable ? 56 * s : 52 * s;
  const innerRadius = maskable ? 88 * s : 84 * s;
  const zScale = maskable ? 0.78 : 1.0;

  const mapZ = (x, y) => [256 * s + (x - 256) * zScale * s, 256 * s + (y - 256) * zScale * s];
  const zPoly = [
    mapZ(150, 162),
    mapZ(362, 162),
    mapZ(362, 214),
    mapZ(230, 306),
    mapZ(362, 306),
    mapZ(362, 358),
    mapZ(150, 358),
    mapZ(150, 306),
    mapZ(282, 214),
    mapZ(150, 214),
  ];
  const [dotX, dotY] = mapZ(350, 138);
  const dotR = 17 * zScale * s;

  const samples = 2; // 2x2 SSAA for crisp anti-aliased edges
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let rAcc = 0, gAcc = 0, bAcc = 0, aAcc = 0;
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const px = x + (sx + 0.5) / samples;
          const py = y + (sy + 0.5) / samples;
          const inOuter = maskable || inRoundedRect(px, py, size / 2, size / 2, size / 2 - pad + pad, size / 2 - pad + pad, radius);
          if (!inOuter) continue;

          // Base background #0B0B0F
          let r = 11, g = 11, b = 15, a = 255;

          // Inner surface #15151D + subtle border #252533
          if (inRoundedRect(px, py, size / 2, size / 2, size / 2 - innerPad, size / 2 - innerPad, innerRadius)) {
            r = 21; g = 21; b = 29;
          } else if (inRoundedRect(px, py, size / 2, size / 2, size / 2 - innerPad + 3 * s, size / 2 - innerPad + 3 * s, innerRadius + 2 * s)) {
            r = 37; g = 37; b = 51;
          }

          // Purple-to-indigo gradient Z glyph
          if (inPolygon(px, py, zPoly)) {
            const t = Math.min(1, Math.max(0, (px / size + py / size) * 0.5));
            r = Math.round(139 + (99 - 139) * t);
            g = Math.round(92 + (102 - 92) * t);
            b = Math.round(246 + (241 - 246) * t);
          }

          // Crisp white accent dot
          const dx = px - dotX;
          const dy = py - dotY;
          if (dx * dx + dy * dy <= dotR * dotR) {
            r = 255; g = 255; b = 255;
          }

          rAcc += r; gAcc += g; bAcc += b; aAcc += a;
        }
      }
      const n = samples * samples;
      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(rAcc / n);
      rgba[idx + 1] = Math.round(gAcc / n);
      rgba[idx + 2] = Math.round(bAcc / n);
      rgba[idx + 3] = Math.round(aAcc / n);
    }
  }
  return encodePng(size, size, rgba);
}

const targets = [
  { name: 'icon-192.png', size: 192, maskable: false },
  { name: 'icon-512.png', size: 512, maskable: false },
  { name: 'icon-maskable-512.png', size: 512, maskable: true },
  { name: 'apple-touch-icon.png', size: 180, maskable: true },
];

for (const t of targets) {
  fs.writeFileSync(path.join(OUT_DIR, t.name), renderIcon(t.size, t.maskable));
  console.log(`Generated ${t.name} (${t.size}x${t.size})`);
}
