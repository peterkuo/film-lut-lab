// Generates minimalist matte-darkroom film frame + aperture icons (180, 192, 512).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function blend(bg, fg, a) {
  return [
    Math.round(bg[0] * (1 - a) + fg[0] * a),
    Math.round(bg[1] * (1 - a) + fg[1] * a),
    Math.round(bg[2] * (1 - a) + fg[2] * a)
  ];
}

function sdfRoundRect(px, py, hw, hh, r) {
  const dx = Math.abs(px) - hw + r;
  const dy = Math.abs(py) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

mkdirSync('icons', { recursive: true });
const BG = [0x1c, 0x1b, 0x19];
const FRAME = [0x2a, 0x28, 0x24];
const CREAM = [0xec, 0xe8, 0xdf];
const AMBER = [0xd4, 0x89, 0x45];

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const aa = 1.25 / n;
  for (let y = 0; y < n; y++) {
    const row = y * (n * 3 + 1);
    data[row] = 0;
    for (let x = 0; x < n; x++) {
      const px = (x + 0.5) / n - 0.5;
      const py = (y + 0.5) / n - 0.5;
      let col = BG;

      // Subtle inner film canister card
      const card = sdfRoundRect(px, py, 0.36, 0.29, 0.055);
      if (card < aa) {
        const a = Math.max(0, Math.min(1, (aa - card) / (2 * aa)));
        col = blend(col, FRAME, a);
      }

      // Film border stroke
      const outer = Math.abs(sdfRoundRect(px, py, 0.36, 0.29, 0.055)) - 0.016;
      if (outer < aa) {
        const a = Math.max(0, Math.min(1, (aa - outer) / (2 * aa)));
        col = blend(col, CREAM, a * 0.92);
      }

      // Sprocket holes top and bottom
      for (const sy of [-0.215, 0.215]) {
        for (const sx of [-0.22, -0.073, 0.073, 0.22]) {
          const sp = sdfRoundRect(px - sx, py - sy, 0.036, 0.021, 0.008);
          if (sp < aa) {
            const a = Math.max(0, Math.min(1, (aa - sp) / (2 * aa)));
            col = blend(col, BG, a);
          }
        }
      }

      // Center aperture ring
      const dist = Math.hypot(px, py);
      const ring = Math.abs(dist - 0.125) - 0.017;
      if (ring < aa) {
        const a = Math.max(0, Math.min(1, (aa - ring) / (2 * aa)));
        col = blend(col, CREAM, a);
      }

      // Inner amber lens dot
      const dot = dist - 0.052;
      if (dot < aa) {
        const a = Math.max(0, Math.min(1, (aa - dot) / (2 * aa)));
        col = blend(col, AMBER, a);
      }

      const off = row + 1 + x * 3;
      data[off] = col[0];
      data[off + 1] = col[1];
      data[off + 2] = col[2];
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
