// Writes the PWA icons (a white bookmark on indigo) as PNG and SVG, with no image libraries.
// Run with `npm run icons`; the output is committed, so this only needs re-running to change the design.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const OUT_DIR = "public/icons";
const BACKGROUND = [79, 70, 229];
const FOREGROUND = [255, 255, 255];

// Bookmark geometry as fractions of the icon size. Maskable icons need a smaller glyph (safe zone).
const SHAPES = {
  any: { left: 0.32, right: 0.68, top: 0.22, bottom: 0.8, notch: 0.16 },
  maskable: { left: 0.37, right: 0.63, top: 0.3, bottom: 0.72, notch: 0.12 },
};

function insideBookmark(x, y, s) {
  if (x < s.left || x > s.right || y < s.top || y > s.bottom) return false;
  const halfWidth = (s.right - s.left) / 2;
  const fromCentre = Math.abs(x - (s.left + halfWidth)) / halfWidth;
  return y <= s.bottom - s.notch + s.notch * fromCentre;
}

function pixels(size, shape) {
  const rows = [];
  for (let py = 0; py < size; py++) {
    const row = [0];
    for (let px = 0; px < size; px++) {
      const colour = insideBookmark((px + 0.5) / size, (py + 0.5) / size, shape) ? FOREGROUND : BACKGROUND;
      row.push(...colour, 255);
    }
    rows.push(Buffer.from(row));
  }
  return Buffer.concat(rows);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function png(size, shape) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([signature, chunk("IHDR", header), chunk("IDAT", deflateSync(pixels(size, shape))), chunk("IEND", Buffer.alloc(0))]);
}

function svg(s) {
  const point = (x, y) => `${x * 100},${y * 100}`;
  const cx = (s.left + s.right) / 2;
  const path = [point(s.left, s.top), point(s.right, s.top), point(s.right, s.bottom), point(cx, s.bottom - s.notch), point(s.left, s.bottom)];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="rgb(${BACKGROUND})"/><polygon points="${path.join(" ")}" fill="#fff"/></svg>\n`;
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(`${OUT_DIR}/icon-192.png`, png(192, SHAPES.any));
writeFileSync(`${OUT_DIR}/icon-512.png`, png(512, SHAPES.any));
writeFileSync(`${OUT_DIR}/icon-maskable-512.png`, png(512, SHAPES.maskable));
writeFileSync(`${OUT_DIR}/icon.svg`, svg(SHAPES.any));
console.log(`Icons written to ${OUT_DIR}`);
