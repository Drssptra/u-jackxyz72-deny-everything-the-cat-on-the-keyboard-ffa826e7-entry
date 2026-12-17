// Deny Everything: The Cat on the Keyboard
// One-frame judged picture, drawn entirely in code (no assets, no network).
// Writes a 1024x1024 PNG to /output/entry.png (falls back to ./entry.png).
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const W = 1024, H = 1024, SS = 2;               // supersample x2 for smooth edges
const w = W * SS, h = H * SS;
const px = new Uint8ClampedArray(w * h * 4);

type RGB = [number, number, number];
const C = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
function blend(x: number, y: number, c: RGB, a: number) {
  if (x < 0 || y < 0 || x >= w || y >= h || a <= 0) return;
  const i = (y * w + x) * 4, ia = 1 - a;
  px[i] = px[i] * ia + c[0] * a; px[i + 1] = px[i + 1] * ia + c[1] * a;
  px[i + 2] = px[i + 2] * ia + c[2] * a; px[i + 3] = 255;
}
const S = (v: number) => v * SS;
// filled rotated ellipse (logical coords)
function ell(cx: number, cy: number, rx: number, ry: number, hex: string, rot = 0, a = 1) {
  const c = C(hex), cs = Math.cos(rot), sn = Math.sin(rot), R = Math.max(rx, ry);
  for (let y = Math.floor(S(cy - R)); y < S(cy + R); y++)
    for (let x = Math.floor(S(cx - R)); x < S(cx + R); x++) {
      const dx = x / SS - cx, dy = y / SS - cy;
      const u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
      if (u * u + v * v <= 1) blend(x, y, c, a);
    }
}
function poly(pts: number[][], hex: string, a = 1) {
  const c = C(hex);
  const ys = pts.map(p => p[1]), xs = pts.map(p => p[0]);
  for (let y = Math.floor(S(Math.min(...ys))); y < S(Math.max(...ys)); y++)
    for (let x = Math.floor(S(Math.min(...xs))); x < S(Math.max(...xs)); x++) {
      const X = x / SS, Y = y / SS; let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > Y) !== (yj > Y) && X < ((xj - xi) * (Y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) blend(x, y, c, a);
    }
}
function rrect(x: number, y: number, rw: number, rh: number, r: number, hex: string, a = 1) {
  const c = C(hex);
  for (let Y = Math.floor(S(y)); Y < S(y + rh); Y++)
    for (let X = Math.floor(S(x)); X < S(x + rw); X++) {
      const lx = X / SS, ly = Y / SS;
      const qx = Math.max(x + r - lx, 0, lx - (x + rw - r));
      const qy = Math.max(y + r - ly, 0, ly - (y + rh - r));
      if (qx * qx + qy * qy <= r * r) blend(X, Y, c, a);
    }
}
// thick round-capped line
function line(x1: number, y1: number, x2: number, y2: number, wid: number, hex: string, a = 1) {
  const c = C(hex), dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1, r = wid / 2;
  for (let y = Math.floor(S(Math.min(y1, y2) - r)); y < S(Math.max(y1, y2) + r); y++)
    for (let x = Math.floor(S(Math.min(x1, x2) - r)); x < S(Math.max(x1, x2) + r); x++) {
      const X = x / SS, Y = y / SS;
      let t = ((X - x1) * dx + (Y - y1) * dy) / len2; t = Math.max(0, Math.min(1, t));
      const ddx = X - (x1 + dx * t), ddy = Y - (y1 + dy * t);
      if (ddx * ddx + ddy * ddy <= r * r) blend(x, y, c, a);
    }
}
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, wid: number, hex: string, alpha = 1) {
  let prev: number[] | null = null;
  for (let t = a0; t <= a1; t += 0.04) {
    const p = [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
    if (prev) line(prev[0], prev[1], p[0], p[1], wid, hex, alpha);
    prev = p;
  }
}
function glow(cx: number, cy: number, r: number, hex: string, aMax: number) {
  const c = C(hex);
  for (let y = Math.floor(S(cy - r)); y < S(cy + r); y++)
    for (let x = Math.floor(S(cx - r)); x < S(cx + r); x++) {
      const d = Math.hypot(x / SS - cx, y / SS - cy) / r;
      if (d < 1) blend(x, y, c, aMax * (1 - d) * (1 - d));
    }
}
// ---- tiny stroke font (unit box, y down) ----
const FONT: Record<string, number[][][]> = {
  A: [[[0, 1], [.5, 0], [1, 1]], [[.22, .62], [.78, .62]]], B: [[[0, 0], [0, 1]], [[0, 0], [.62, 0], [.8, .22], [.62, .46], [0, .46]], [[0, .46], [.7, .46], [.88, .72], [.7, 1], [0, 1]]],
  C: [[[.9, .18], [.55, 0], [.18, .18], [0, .5], [.18, .82], [.55, 1], [.9, .82]]], D: [[[0, 0], [0, 1]], [[0, 0], [.55, 0], [.95, .3], [.95, .7], [.55, 1], [0, 1]]],
  E: [[[.9, 0], [0, 0], [0, 1], [.9, 1]], [[0, .5], [.7, .5]]], F: [[[.9, 0], [0, 0], [0, 1]], [[0, .5], [.68, .5]]],
  G: [[[.92, .2], [.55, 0], [.16, .2], [0, .55], [.2, .86], [.58, 1], [.95, .85], [.95, .58], [.6, .58]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, .5], [1, .5]]], I: [[[.5, 0], [.5, 1]], [[.15, 0], [.85, 0]], [[.15, 1], [.85, 1]]],
  J: [[[.85, 0], [.85, .78], [.55, 1], [.12, .88]]], K: [[[0, 0], [0, 1]], [[.9, 0], [0, .55]], [[.28, .42], [.95, 1]]],
  L: [[[0, 0], [0, 1], [.9, 1]]], M: [[[0, 1], [0, 0], [.5, .55], [1, 0], [1, 1]]],
  N: [[[0, 1], [0, 0], [1, 1], [1, 0]]], O: [[[.5, 0], [.9, .15], [1, .5], [.9, .85], [.5, 1], [.1, .85], [0, .5], [.1, .15], [.5, 0]]],
  P: [[[0, 1], [0, 0], [.68, 0], [.95, .25], [.68, .5], [0, .5]]], Q: [[[.5, 0], [.9, .15], [1, .5], [.9, .85], [.5, 1], [.1, .85], [0, .5], [.1, .15], [.5, 0]], [[.62, .72], [1, 1]]],
  R: [[[0, 1], [0, 0], [.68, 0], [.95, .25], [.68, .5], [0, .5]], [[.45, .5], [.95, 1]]],
  S: [[[.9, .16], [.5, 0], [.12, .18], [.18, .42], [.82, .58], [.88, .82], [.5, 1], [.1, .84]]],
  T: [[[0, 0], [1, 0]], [[.5, 0], [.5, 1]]], U: [[[0, 0], [0, .72], [.28, 1], [.72, 1], [1, .72], [1, 0]]],
  V: [[[0, 0], [.5, 1], [1, 0]]], W: [[[0, 0], [.22, 1], [.5, .35], [.78, 1], [1, 0]]],
  X: [[[0, 0], [1, 1]], [[1, 0], [0, 1]]], Y: [[[0, 0], [.5, .48], [1, 0]], [[.5, .48], [.5, 1]]],
  Z: [[[0, 0], [1, 0], [0, 1], [1, 1]]],
  "0": [[[.5, 0], [.9, .15], [1, .5], [.9, .85], [.5, 1], [.1, .85], [0, .5], [.1, .15], [.5, 0]]],
  "1": [[[.3, .18], [.62, 0], [.62, 1]]], "2": [[[.12, .2], [.5, 0], [.88, .2], [.85, .45], [0, 1], [.95, 1]]],
  "3": [[[.15, .12], [.6, 0], [.88, .25], [.6, .48], [.3, .48]], [[.6, .48], [.9, .72], [.6, 1], [.12, .88]]],
  "4": [[[.68, 1], [.68, 0], [0, .68], [1, .68]]], "5": [[[.9, 0], [.15, 0], [.12, .42], [.68, .38], [.92, .62], [.7, .95], [.15, .9]]],
  "6": [[[.85, .15], [.4, .05], [.08, .45], [.12, .82], [.5, 1], [.88, .85], [.9, .58], [.55, .42], [.12, .55]]],
  "7": [[[0, 0], [1, 0], [.42, 1]]], "8": [[[.5, .48], [.15, .3], [.25, .05], [.75, .05], [.85, .3], [.5, .48], [.12, .7], [.28, 1], [.72, 1], [.88, .7], [.5, .48]]],
  "9": [[[.15, .85], [.6, .95], [.92, .55], [.88, .18], [.5, 0], [.12, .15], [.1, .42], [.45, .58], [.88, .45]]],
  "?": [[[.15, .2], [.5, 0], [.88, .2], [.85, .45], [.5, .62], [.5, .78]]], "!": [[[.5, 0], [.5, .72]]],
  ".": [], ";": [[[.5, .3], [.42, .5]]], ",": [[[.55, .78], [.4, 1]]], "'": [[[.5, 0], [.42, .25]]],
  "-": [[[.1, .5], [.9, .5]]], "/": [[[.85, 0], [.15, 1]]], ":": [],
};
function text(str: string, x: number, y: number, size: number, hex: string, wid = 3, spacing = 0.72) {
  let cx = x;
  for (const chRaw of str.toUpperCase()) {
    const ch = chRaw;
    if (ch === "." || ch === ":" || ch === "!" || ch === "?" || ch === ";") {
      if (ch !== ";") ell(cx + size * 0.5, y + size * 0.94, wid * 0.9, wid * 0.9, hex);
      if (ch === ":") ell(cx + size * 0.5, y + size * 0.3, wid * 0.9, wid * 0.9, hex);
    }
    const glyph = FONT[ch];
    if (glyph) for (const stroke of glyph)
      for (let i = 1; i < stroke.length; i++)
        line(cx + stroke[i - 1][0] * size, y + stroke[i - 1][1] * size,
             cx + stroke[i][0] * size, y + stroke[i][1] * size, wid, hex);
    cx += size * spacing;
  }
  return cx;
}

// ============================ SCENE ============================
// wall: deep teal-navy gradient with warm vignette
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const t = y / h, i = (y * w + x) * 4;
  px[i] = 44 + 30 * (1 - t); px[i + 1] = 62 + 26 * (1 - t); px[i + 2] = 96 + 30 * (1 - t); px[i + 3] = 255;
}
glow(770, 270, 520, "#9fe8d8", 0.30);          // monitor light spill
glow(120, 130, 340, "#ffd9a0", 0.35);          // warm lamp, top-left
// picture frame + sticky notes on wall
rrect(48, 52, 150, 118, 8, "#22314e"); rrect(60, 64, 126, 94, 5, "#f4e3c2");
ell(96, 96, 20, 20, "#f2a65a"); poly([[62, 158], [112, 112], [146, 140], [172, 118], [186, 158]], "#7fb069");
for (const [nx, ny, nc, nr] of [[228, 66, "#ffd166", -0.06], [300, 92, "#ff9db0", 0.05], [238, 146, "#a8e6cf", 0.03]] as const) {
  poly([[nx, ny], [nx + 58, ny + nr * 58], [nx + 58, ny + 58], [nx, ny + 58 - nr * 58]], nc);
  line(nx + 10, ny + 20, nx + 46, ny + 20, 4, "#8a7a5c", 0.7);
  line(nx + 10, ny + 34, nx + 40, ny + 34, 4, "#8a7a5c", 0.7);
}
// ---- monitor (behind, right) ----
rrect(572, 62, 424, 404, 22, "#1c2436");
rrect(592, 82, 384, 340, 12, "#d9f7ec");
glow(784, 250, 300, "#ffffff", 0.25);
rrect(592, 82, 384, 40, 12, "#bfe9da");
ell(618, 102, 8, 8, "#ff6b6b"); ell(646, 102, 8, 8, "#ffd166"); ell(674, 102, 8, 8, "#51cf66");
text("IMPORTANT WORK.TXT", 700, 92, 17, "#3d6b5c", 3.2, 0.82);
// the gibberish the cat typed
const gib = ["ASDFJKL;ASDF", "QWERTYUIOP[]", "ZZZZZZZZZZZZ", "ASDASDASDASD", ";;;;;,,,,,,,", "POIUYTREWQAS"];
gib.forEach((g, i) => text(g, 616, 142 + i * 40, 26, i === 2 ? "#e4572e" : "#24584a", 4.4, 0.84));
rrect(616, 388, 17, 28, 2, "#24584a");           // cursor block
text("UNSAVED!", 800, 392, 22, "#e4572e", 4, 0.84);
poly([[742, 466], [826, 466], [848, 540], [720, 540]], "#1c2436"); // stand
// desk
poly([[0, 742], [1024, 742], [1024, 1024], [0, 1024]], "#8a5a3b");
poly([[0, 742], [1024, 742], [1024, 776], [0, 776]], "#a06a42");
for (let i = 0; i < 5; i++) line(0, 820 + i * 52, 1024, 806 + i * 52, 3, "#74482c", 0.55);
glow(512, 800, 620, "#ffcf99", 0.16);

// ---- CAT body (behind keyboard) ----
const FUR = "#f59b42", FURD = "#dd7c26", CREAM = "#fff1dc", INK = "#40260f";
ell(905, 700, 120, 46, FURD, -0.5);             // tail sweeping right
ell(955, 640, 66, 34, FUR, -0.9);
line(930, 668, 962, 700, 15, FURD); line(958, 622, 986, 650, 14, FURD);
ell(430, 760, 300, 260, FUR);                   // body
ell(430, 800, 180, 190, CREAM);                 // chest
for (let i = 0; i < 4; i++) arc(250 + i * 8, 700 + i * 46, 66, 40, 2.6, 3.9, 13, FURD, 0.8);
// raised "wasn't me!" paw, left
line(250, 700, 158, 585, 92, FUR);
ell(150, 545, 74, 84, FUR, -0.18);
ell(150, 562, 46, 52, CREAM, -0.18);
ell(150, 578, 24, 19, "#ff8fab");               // main pad
for (const [tx, ty] of [[112, 520], [140, 500], [172, 502], [196, 526]] as const) ell(tx, ty, 13, 17, "#ff8fab");
// ears
poly([[215, 330], [238, 128], [392, 238]], FUR);
poly([[452, 222], [612, 112], [642, 322]], FUR);
poly([[252, 300], [266, 182], [356, 246]], "#ffb3c1");
poly([[488, 232], [588, 166], [604, 292]], "#ffb3c1");
line(238, 128, 392, 238, 10, FURD, 0.5); line(612, 112, 642, 322, 10, FURD, 0.5);
// head, tilted in denial
ell(430, 448, 272, 238, FUR, -0.05);
ell(430, 540, 168, 118, CREAM, -0.03);          // muzzle / cheeks
ell(262, 520, 62, 40, "#ffb38a", 0.3, 0.75);    // blush
ell(600, 500, 62, 40, "#ffb38a", -0.3, 0.75);
// forehead + cheek stripes
for (const [sx, sy, ex, ey] of [[368, 252, 374, 318], [432, 240, 432, 312], [496, 252, 490, 318]] as const)
  line(sx, sy, ex, ey, 17, FURD, 0.9);
line(196, 452, 268, 466, 14, FURD, 0.85); line(204, 502, 272, 502, 14, FURD, 0.85);
line(664, 432, 594, 448, 14, FURD, 0.85); line(658, 484, 590, 484, 14, FURD, 0.85);
// raised innocent brows
arc(338, 392, 62, 40, Math.PI * 1.08, Math.PI * 1.92, 13, INK);
arc(532, 380, 62, 40, Math.PI * 1.08, Math.PI * 1.92, 13, INK);
// huge wide eyes, pupils darting sideways at the viewer
ell(338, 452, 66, 78, "#ffffff"); ell(532, 442, 66, 78, "#ffffff");
ell(338, 452, 66, 78, "#000000", 0, 0);         // (keeps layering explicit)
arc(338, 452, 66, 78, 0, Math.PI * 2, 7, INK, 0.9);
arc(532, 442, 66, 78, 0, Math.PI * 2, 7, INK, 0.9);
ell(366, 438, 30, 40, "#2b1a08"); ell(560, 428, 30, 40, "#2b1a08");
ell(378, 420, 11, 14, "#ffffff"); ell(572, 410, 11, 14, "#ffffff");
ell(352, 458, 6, 8, "#ffffff", 0, 0.9); ell(546, 448, 6, 8, "#ffffff", 0, 0.9);
// nose + tiny denying mouth (small flat "o", off to one side)
poly([[408, 528], [456, 528], [432, 556]], "#ff6b8a");
line(432, 556, 432, 572, 6, INK);
arc(410, 572, 24, 15, 0.15 * Math.PI, 0.95 * Math.PI, 7, INK);
arc(456, 572, 24, 15, 0.05 * Math.PI, 0.85 * Math.PI, 7, INK);
ell(512, 592, 15, 19, "#7a3b2e");               // little shocked "o"
ell(512, 598, 8, 9, "#ff8fab");
// whiskers
for (const [x1, y1, x2, y2] of [[300, 540, 148, 512], [302, 566, 156, 572], [308, 590, 190, 628],
                                [562, 528, 716, 492], [560, 554, 712, 552], [554, 578, 676, 612]] as const)
  line(x1, y1, x2, y2, 5, "#ffffff", 0.85);
// sweat drop of guilt
poly([[706, 300], [742, 372], [670, 372]], "#7fd4f7");
ell(706, 378, 37, 34, "#7fd4f7"); ell(692, 366, 10, 14, "#e3f7ff");
// speech bubble: ME?!
ell(150, 268, 128, 84, "#ffffff"); poly([[238, 322], [316, 386], [196, 344]], "#ffffff");
arc(150, 268, 128, 84, 0, Math.PI * 2, 8, INK, 0.9);
text("ME?!", 52, 232, 66, "#e4572e", 12, 0.92);

// ---- keyboard across the foreground ----
poly([[38, 1024], [196, 782], [912, 782], [1006, 1024]], "#2e3448");
poly([[58, 1024], [210, 800], [898, 800], [984, 1024]], "#3d4560");
const rows = ["1234567890", "QWERTYUIOP", "ASDFGHJKL;", "ZXCVBNM,./"];
for (let r = 0; r < 4; r++) {
  const t0 = r / 4, t1 = (r + 1) / 4;
  const yA = 812 + t0 * 196, yB = 812 + t1 * 196 - 12;
  const xLA = 228 - t0 * 118, xRA = 880 + t0 * 62, xLB = 228 - t1 * 118, xRB = 880 + t1 * 62;
  for (let ci = 0; ci < 10; ci++) {
    const u0 = ci / 10, u1 = (ci + 1) / 10;
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const quad = [
      [lerp(xLA, xRA, u0) + 5, yA], [lerp(xLA, xRA, u1) - 5, yA],
      [lerp(xLB, xRB, u1) - 6, yB], [lerp(xLB, xRB, u0) + 6, yB]];
    const pressed = r >= 2 && ci >= 6 && ci <= 8;         // keys under the guilty paw
    poly(quad, pressed ? "#ffb703" : (r % 2 ? "#e9e4d8" : "#f7f2e7"));
    const ch = rows[r][ci];
    const kx = (quad[0][0] + quad[2][0]) / 2, ky = (quad[0][1] + quad[2][1]) / 2;
    text(ch, kx - 11, ky - 14, 27, pressed ? "#7a4a00" : "#4a4a55", 4.2, 0.7);
  }
}
// spacebar
poly([[330, 990], [700, 990], [716, 1024], [312, 1024]], "#e9e4d8");
// guilty paw planted on the keys
line(610, 690, 712, 872, 104, FUR);
ell(728, 902, 96, 72, FUR, 0.12);
ell(728, 922, 66, 46, CREAM, 0.12);
for (const [tx, ty] of [[664, 872], [712, 856], [762, 858], [800, 880]] as const) {
  ell(tx, ty, 25, 30, FUR); ell(tx, ty + 12, 13, 15, "#ff8fab");
}
line(676, 916, 676, 944, 6, FURD); line(728, 922, 728, 950, 6, FURD); line(778, 916, 778, 944, 6, FURD);
// motion / impact ticks around paw
for (const [x1, y1, x2, y2] of [[596, 830, 556, 796], [852, 822, 896, 790], [726, 786, 726, 738]] as const)
  line(x1, y1, x2, y2, 11, "#ffd166");
// mug + mouse on the desk
rrect(872, 668, 86, 96, 12, "#e4572e"); arc(966, 716, 30, 34, -1.2, 1.2, 13, "#e4572e");
ell(915, 672, 42, 12, "#6f3b1f"); text("CAT", 878, 700, 26, "#ffffff", 4.4, 0.9);
line(900, 640, 892, 612, 6, "#ffffff", 0.55); line(930, 640, 938, 610, 6, "#ffffff", 0.55);
ell(108, 902, 52, 74, "#39415c", 0.25); line(108, 838, 122, 900, 5, "#9aa7c7");
glow(512, 470, 760, "#ffd9a0", 0.10);           // warm finish

// ---- downscale + PNG encode ----
const out = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let r = 0, g = 0, b = 0;
  for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
    const i = ((y * SS + dy) * w + x * SS + dx) * 4;
    r += px[i]; g += px[i + 1]; b += px[i + 2];
  }
  const o = (y * W + x) * 4, n = SS * SS;
  out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c; }
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, data.length);
  const td = new Uint8Array(4 + data.length);
  td.set([...type].map(ch => ch.charCodeAt(0)), 0); td.set(data, 4);
  const crc = new Uint8Array(4); new DataView(crc.buffer).setUint32(0, crc32(td));
  const all = new Uint8Array(12 + data.length);
  all.set(len, 0); all.set(td, 4); all.set(crc, 8 + data.length);
  return all;
}
const ihdr = new Uint8Array(13); const dv = new DataView(ihdr.buffer);
dv.setUint32(0, W); dv.setUint32(4, H); ihdr[8] = 8; ihdr[9] = 6;
const raw = new Uint8Array(H * (1 + W * 4));
for (let y = 0; y < H; y++) raw.set(out.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", new Uint8Array(0)),
]);
let dest = "/output/entry.png";
try { mkdirSync("/output", { recursive: true }); } catch { dest = "entry.png"; }
try { writeFileSync(dest, png); } catch { dest = "entry.png"; writeFileSync(dest, png); }
console.log(`wrote ${dest} (${png.length} bytes, ${W}x${H})`);
