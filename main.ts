// The Daily World - Friday 4 December 2026
// Draws a one-image newspaper front page summing up the day's world news.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024, H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const CREAM: RGB = [247, 242, 231];
const INK: RGB = [26, 24, 22];
const RED: RGB = [176, 32, 40];
const NAVY: RGB = [24, 52, 96];
const TEAL: RGB = [0, 110, 110];
const GOLD: RGB = [196, 140, 20];
const GREEN: RGB = [34, 110, 60];
const PURPLE: RGB = [92, 52, 128];
const GREY: RGB = [90, 86, 80];
const WHITE: RGB = [255, 255, 255];
const SKY: RGB = [140, 190, 225];
const SAND: RGB = [226, 205, 160];

function set(x: number, y: number, c: RGB) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c);
}
function frame(x: number, y: number, w: number, h: number, c: RGB, t = 3) {
  rect(x, y, w, t, c); rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c); rect(x + w - t, y, t, h, c);
}
function disc(cx: number, cy: number, r: number, c: RGB) {
  for (let j = cy - r; j <= cy + r; j++)
    for (let i = cx - r; i <= cx + r; i++)
      if ((i - cx) * (i - cx) + (j - cy) * (j - cy) <= r * r) set(i, j, c);
}
function ring(cx: number, cy: number, r: number, c: RGB, t = 4) {
  for (let j = cy - r; j <= cy + r; j++)
    for (let i = cx - r; i <= cx + r; i++) {
      const d = Math.sqrt((i - cx) * (i - cx) + (j - cy) * (j - cy));
      if (d <= r && d >= r - t) set(i, j, c);
    }
}

// 5x7 bitmap font, uppercase.
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", ".#.#.", "..#..", "..#..", "..#..", ".#.#.", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", "#####"],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["#####", "...#.", "..#..", "...#.", "....#", "#...#", ".###."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".....", "..#.."],
  ",": [".....", ".....", ".....", ".....", ".....", "..#..", ".#..."],
  ":": [".....", ".....", "..#..", ".....", ".....", "..#..", "....."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
  $: ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
  "%": ["##..#", "##.#.", "....#", "...#.", "..#..", ".#...", "#..##"],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  "?": [".###.", "#...#", "....#", "..##.", "..#..", ".....", "..#.."],
};
function textW(s: string, scale: number) { return s.length * 6 * scale - scale; }
function text(x: number, y: number, s: string, scale: number, c: RGB) {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] || FONT["?"];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "#") rect(cx + col * scale, y + r * scale, scale, scale, c);
    cx += 6 * scale;
  }
}
function textC(cx: number, y: number, s: string, scale: number, c: RGB) {
  text(Math.round(cx - textW(s, scale) / 2), y, s, scale, c);
}

// ---- page ----
rect(0, 0, W, H, CREAM);
frame(14, 14, W - 28, H - 28, INK, 4);

// top date bar
rect(14, 14, W - 28, 52, RED);
textC(W / 2, 28, "FRIDAY 4 DECEMBER 2026", 4, WHITE);

// masthead
textC(W / 2, 84, "THE DAILY WORLD", 9, INK);
rect(60, 160, W - 120, 4, INK);
textC(W / 2, 172, "ONE DAY OF WORLD NEWS, IN ONE IMAGE", 3, GREY);
rect(60, 202, W - 120, 2, INK);

// ---- lead story: Venezuela ----
const leadY = 220;
frame(36, leadY, 952, 216, INK, 3);
rect(36, leadY, 952, 34, NAVY);
text(52, leadY + 8, "VENEZUELA", 3, WHITE);
text(52, leadY + 44, "GONZALEZ RETURNS", 6, INK);
text(52, leadY + 88, "FROM EXILE", 6, INK);
text(52, leadY + 138, "CARACAS: OPPOSITION LEADER", 3, INK);
text(52, leadY + 161, "LANDS HOME AFTER MADURO'S", 3, INK);
text(52, leadY + 184, "REMOVAL. CROWDS: VOTE NOW", 3, RED);
// crowd dots under the flag
for (let i = 0; i < 9; i++) {
  disc(664 + i * 32, leadY + 196, 7, INK);
  rect(658 + i * 32, leadY + 203, 12, 10, INK);
}
// flag stripes + sun
rect(640, leadY + 52, 300, 42, GOLD);
rect(640, leadY + 94, 300, 42, NAVY);
rect(640, leadY + 136, 300, 42, RED);
disc(790, leadY + 115, 26, WHITE);
disc(790, leadY + 115, 18, GOLD);

// ---- story panels ----
type Story = { tag: string; color: RGB; head: string[]; body: string[]; icon: string };
const stories: Story[] = [
  {
    tag: "GAZA", color: TEAL,
    head: ["500 TROOPS FOR", "GAZA FORCE"],
    body: ["INTERNATIONAL FORCE", "TO DEPLOY WITHIN", "TWO MONTHS."],
    icon: "shield",
  },
  {
    tag: "EUROPE", color: NAVY,
    head: ["BERLIN CALLS", "RUSSIA ENVOY"],
    body: ["DRONE HIT KYIV", "EMBASSY. MISSILES", "PLEDGED TO KYIV."],
    icon: "missile",
  },
  {
    tag: "TECH - USA", color: PURPLE,
    head: ["NVIDIA CHIEF", "FACES SENATE"],
    body: ["HUANG PRESSED ON", "CHIPS DIVERTED", "TO CHINA."],
    icon: "chip",
  },
  {
    tag: "EUROPEAN UNION", color: GREEN,
    head: ["MIGRATION POOL", "CUT TO 30,000"],
    body: ["RELOCATION OR", "600M EUR AGREED", "FOR 2027."],
    icon: "stars",
  },
  {
    tag: "SCIENCE", color: GOLD,
    head: ["THOUSANDS OF", "NEW WORLDS"],
    body: ["GAIA: EXOPLANETS", "PLUS 23 DORMANT", "BLACK HOLES."],
    icon: "planet",
  },
  {
    tag: "MARKETS", color: RED,
    head: ["OIL SLIDES ON", "OVERSUPPLY"],
    body: ["BRENT $92.94", "DOWN 2.5%. WTI", "$84.36."],
    icon: "barrel",
  },
];

function icon(kind: string, x: number, y: number, c: RGB) {
  if (kind === "shield") {
    rect(x + 18, y, 54, 10, c); rect(x + 12, y + 10, 66, 30, c);
    rect(x + 22, y + 40, 46, 14, c); rect(x + 34, y + 54, 22, 12, c);
    rect(x + 40, y + 18, 10, 30, WHITE); rect(x + 30, y + 28, 30, 10, WHITE);
  } else if (kind === "missile") {
    rect(x + 36, y + 6, 16, 52, c);
    rect(x + 42, y, 4, 8, c);
    rect(x + 24, y + 44, 12, 18, c); rect(x + 52, y + 44, 12, 18, c);
    disc(x + 44, y + 66, 7, GOLD);
  } else if (kind === "chip") {
    frame(x + 16, y + 12, 56, 56, c, 5);
    rect(x + 32, y + 28, 24, 24, c);
    for (let i = 0; i < 4; i++) {
      rect(x + 24 + i * 12, y, 5, 12, c);
      rect(x + 24 + i * 12, y + 68, 5, 12, c);
      rect(x, y + 24 + i * 12, 16, 5, c);
      rect(x + 72, y + 24 + i * 12, 16, 5, c);
    }
  } else if (kind === "stars") {
    ring(x + 44, y + 40, 34, c, 4);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      disc(x + 44 + Math.round(34 * Math.cos(a)), y + 40 + Math.round(34 * Math.sin(a)), 4, GOLD);
    }
    disc(x + 44, y + 40, 5, GOLD);
  } else if (kind === "planet") {
    disc(x + 40, y + 40, 24, c);
    ring(x + 40, y + 40, 38, GOLD, 4);
    disc(x + 76, y + 12, 5, c);
    disc(x + 8, y + 70, 4, c);
  } else if (kind === "barrel") {
    rect(x + 22, y + 8, 44, 64, c);
    rect(x + 22, y + 24, 44, 6, WHITE);
    rect(x + 22, y + 50, 44, 6, WHITE);
    text(x + 30, y + 32, "$", 3, WHITE);
  }
}

const colW = 466, rowH = 158, gx = 36, gy = 448;
stories.forEach((s, i) => {
  const x = gx + (i % 2) * (colW + 20);
  const y = gy + Math.floor(i / 2) * (rowH + 12);
  frame(x, y, colW, rowH, INK, 3);
  rect(x, y, colW, 30, s.color);
  text(x + 14, y + 7, s.tag, 3, WHITE);
  s.head.forEach((ln, k) => text(x + 14, y + 40 + k * 32, ln, 4, INK));
  s.body.forEach((ln, k) => text(x + 14, y + 104 + k * 18, ln, 2, GREY));
  icon(s.icon, x + colW - 104, y + 46, s.color);
});

// footer ticker
const fy = gy + 3 * rowH + 2 * 12 + 12;
rect(36, fy, 952, 44, INK);
textC(W / 2, fy + 12, "ALSO TODAY: AI FIRMS URGE FASTER ENCRYPTION UPGRADE", 3, WHITE);

// ---- PNG encode (deterministic) ----
const crcTable: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
