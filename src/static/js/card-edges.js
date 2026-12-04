// Classical card proposals: find a card by its printed border instead of
// asking a network where the corners are.
//
// The corner model answers "what looks card-shaped", so a face under the camera
// scores 95% and a card held beside it is not proposed at all — measured on a
// real frame: two proposals, both on the face, the card absent. A card has
// something a face does not: a rectangle of strong, aligned gradient around a
// printed area. That is what this finds.
//
// Same recipe as quickdraw.cards' full-frame detector — gradients, an adaptive
// threshold, connected components, a minimum-area rectangle, then four lines
// fitted to the border evidence and intersected — in plain JS: a few
// milliseconds on a 480 px frame, no tensors, no WASM, safe on the main thread.
//
// Proposals come back in the source's own pixels, ordered top-left, top-right,
// bottom-right, bottom-left, which is the order cropCardStraight() expects.

const MAX_EDGE = 480;   // working width; every quad is scaled back afterwards
const MIN_SHORT = 36;   // shortest quad edge, working pixels
const CARD_RATIO_MIN = 0.47;   // 63:88 is 0.716; a tilted or foreshortened
const CARD_RATIO_MAX = 0.88;   // card stays inside this band
const MIN_AREA_FRACTION = 0.0035;
const MAX_AREA_FRACTION = 0.94;
const MAX_OPPOSITE_RATIO = 1.85;   // a card is a rectangle, not a trapezoid

let _canvas = null;

/** Draw the source at working size and return its luma plane and scale factors. */
function readFrame(source, maxEdge) {
  const sw = source.videoWidth || source.naturalWidth || source.width || 0;
  const sh = source.videoHeight || source.naturalHeight || source.height || 0;
  if (!sw || !sh) return null;
  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  const w = Math.max(16, Math.round(sw * scale));
  const h = Math.max(16, Math.round(sh * scale));
  if (!_canvas) _canvas = document.createElement('canvas');
  _canvas.width = w;
  _canvas.height = h;
  const ctx = _canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray = new Float32Array(w * h);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114;
  }
  return { gray, width: w, height: h, scaleX: sw / w, scaleY: sh / h };
}

/** Sobel gradients plus a threshold that follows the frame's own contrast. */
function gradients(gray, w, h) {
  const gx = new Float32Array(gray.length);
  const gy = new Float32Array(gray.length);
  const mag = new Float32Array(gray.length);
  const hist = new Uint32Array(256);
  let samples = 0;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const p = row + x;
      const dx = (gray[p - w + 1] + 2 * gray[p + 1] + gray[p + w + 1]
                - gray[p - w - 1] - 2 * gray[p - 1] - gray[p + w - 1]) / 4;
      const dy = (gray[p + w - 1] + 2 * gray[p + w] + gray[p + w + 1]
                - gray[p - w - 1] - 2 * gray[p - w] - gray[p - w + 1]) / 4;
      gx[p] = dx;
      gy[p] = dy;
      const m = Math.abs(dx) + Math.abs(dy);
      mag[p] = m;
      if (m > 2) {
        hist[Math.min(255, m | 0)]++;
        samples++;
      }
    }
  }
  // A dim room and a bright desk need different absolute cutoffs, so take the
  // 62nd percentile of the gradient histogram and sit a little under it.
  let cumulative = 0;
  let threshold = 12;
  for (let i = 0; i < 256; i++) {
    cumulative += hist[i];
    if (cumulative >= samples * 0.62) {
      threshold = Math.min(34, Math.max(9, i * 0.72));
      break;
    }
  }
  return { gx, gy, mag, threshold };
}

/** Dilate then erode: joins a border broken by one soft pixel. */
function closeMask(mask, w, h) {
  const a = new Uint8Array(mask.length);
  const b = new Uint8Array(mask.length);
  const c = new Uint8Array(mask.length);
  const out = new Uint8Array(mask.length);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      a[p] = mask[p - 1] | mask[p] | mask[p + 1];
    }
  }
  for (let p = w; p < mask.length - w; p++) b[p] = a[p - w] | a[p] | a[p + w];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      c[p] = b[p - 1] & b[p] & b[p + 1];
    }
  }
  for (let p = w; p < mask.length - w; p++) out[p] = c[p - w] & c[p] & c[p + w];
  return out;
}

/** Connected components of the edge mask, with the per-row extremes of each. */
function components(mask, w, h) {
  const visited = new Uint8Array(mask.length);
  const blobs = [];
  const stack = [];
  for (let seed = 0; seed < mask.length; seed++) {
    if (visited[seed] || !mask[seed]) continue;
    const rowsMin = new Int32Array(h).fill(w);
    const rowsMax = new Int32Array(h).fill(-1);
    let minx = w, maxx = -1, miny = h, maxy = -1, count = 0;
    stack.length = 0;
    stack.push(seed);
    // Flood full horizontal runs rather than testing eight neighbours per
    // pixel: the edge mask is thin and the runs are long.
    while (stack.length) {
      const p = stack.pop();
      if (visited[p]) continue;
      const y = (p / w) | 0;
      const row = y * w;
      let left = p - row;
      let right = left;
      while (left > 0 && !visited[row + left - 1] && mask[row + left - 1]) left--;
      while (right < w - 1 && !visited[row + right + 1] && mask[row + right + 1]) right++;
      for (let x = left; x <= right; x++) visited[row + x] = 1;
      count += right - left + 1;
      if (left < minx) minx = left;
      if (right > maxx) maxx = right;
      if (y < miny) miny = y;
      if (y > maxy) maxy = y;
      if (left < rowsMin[y]) rowsMin[y] = left;
      if (right > rowsMax[y]) rowsMax[y] = right;
      for (let dy = -1; dy <= 1; dy += 2) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        const next = yy * w;
        let active = false;
        for (let x = left; x <= right; x++) {
          const q = next + x;
          const ok = !visited[q] && mask[q];
          if (ok && !active) stack.push(q);
          active = ok;
        }
      }
    }
    if (count < 60 || maxx - minx < 8 || maxy - miny < 8) continue;
    const points = [];
    for (let y = miny; y <= maxy; y++) {
      if (rowsMax[y] < 0) continue;
      points.push({ x: rowsMin[y], y }, { x: rowsMax[y], y });
    }
    if (points.length < 8) continue;
    blobs.push({ points, count, minx, maxx, miny, maxy });
  }
  return blobs;
}

function cross(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/** Convex hull (monotone chain) of a component's boundary points. */
function convexHull(points) {
  points.sort((a, b) => a.x - b.x || a.y - b.y);
  const lower = [];
  const upper = [];
  for (const p of points) {
    while (lower.length > 1 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    while (upper.length > 1 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/** The smallest-area enclosing rectangle of a hull (rotating calipers). */
function minimumRectangle(hull) {
  if (!hull || hull.length < 4) return null;
  let best = null;
  let bestArea = Infinity;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < 3) continue;
    const ux = (b.x - a.x) / length;
    const uy = (b.y - a.y) / length;
    const vx = -uy;
    const vy = ux;
    let l = Infinity, r = -Infinity, t = Infinity, bt = -Infinity;
    for (const p of hull) {
      const u = p.x * ux + p.y * uy;
      const v = p.x * vx + p.y * vy;
      if (u < l) l = u;
      if (u > r) r = u;
      if (v < t) t = v;
      if (v > bt) bt = v;
    }
    const area = (r - l) * (bt - t);
    if (area >= bestArea) continue;
    bestArea = area;
    best = [[l, t], [r, t], [r, bt], [l, bt]].map(([u, v]) => ({
      x: u * ux + v * vx,
      y: u * uy + v * vy,
    }));
  }
  return best;
}

/** Corners clockwise from the one nearest the top-left, the order the crop expects. */
function orderQuad(q) {
  const cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4;
  const cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
  const sorted = q.slice().sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  let start = 0;
  let best = Infinity;
  for (let i = 0; i < 4; i++) {
    const d = sorted[i].x + sorted[i].y;
    if (d < best) {
      best = d;
      start = i;
    }
  }
  return sorted.slice(start).concat(sorted.slice(0, start));
}

/**
 * Keep a quad's corners inside the frame. The rectangle encloses a hull whose
 * points are all in frame, but its own corners can still stick out by a few
 * pixels; a card at the edge of the view is a normal thing to hold up, and the
 * crop clamps to the frame anyway.
 */
function clampQuad(q, w, h) {
  return q.map(p => ({
    x: Math.min(w - 0.51, Math.max(0.51, p.x)),
    y: Math.min(h - 0.51, Math.max(0.51, p.y)),
  }));
}

/** Reject anything that is not a card-shaped rectangle inside the frame. */
function quadShape(q, w, h, minShort, maxArea, note) {
  const fail = why => { if (note) note(why); return null; };
  if (!q || q.length !== 4) return fail('arity');
  if (q.some(p => !isFinite(p.x) || !isFinite(p.y))) return fail('finite');
  if (q.some(p => p.x < -0.5 || p.y < -0.5 || p.x > w - 0.5 || p.y > h - 0.5)) return fail('outside');
  const len = q.map((p, i) => Math.hypot(q[(i + 1) % 4].x - p.x, q[(i + 1) % 4].y - p.y));
  const sideA = (len[0] + len[2]) / 2;
  const sideB = (len[1] + len[3]) / 2;
  const short = Math.min(sideA, sideB);
  const long = Math.max(sideA, sideB);
  if (short < minShort) return fail('short');
  if (long < short * 1.15) return fail('oblong');
  const ratio = short / long;
  if (ratio < CARD_RATIO_MIN || ratio > CARD_RATIO_MAX) return fail('ratio');
  const opposite = Math.max(
    Math.max(len[0], len[2]) / Math.max(1, Math.min(len[0], len[2])),
    Math.max(len[1], len[3]) / Math.max(1, Math.min(len[1], len[3])),
  );
  if (opposite > MAX_OPPOSITE_RATIO) return fail('opposite');
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const p1 = q[i];
    const p2 = q[(i + 1) % 4];
    area += p1.x * p2.y - p2.x * p1.y;
  }
  area = Math.abs(area) / 2;
  if (area < w * h * MIN_AREA_FRACTION) return fail('small');
  if (area > w * h * (maxArea || MAX_AREA_FRACTION)) return fail('large');
  // Every corner convex, and none flattened into a line: a card has four real
  // corners, a table edge or a shoulder does not.
  for (let i = 0; i < 4; i++) {
    const prev = q[(i + 3) % 4];
    const cur = q[i];
    const next = q[(i + 1) % 4];
    if (cross(prev, cur, next) <= 0) return fail('notconvex');
    const cosine = ((prev.x - cur.x) * (next.x - cur.x) + (prev.y - cur.y) * (next.y - cur.y))
                 / (Math.hypot(prev.x - cur.x, prev.y - cur.y) * Math.hypot(next.x - cur.x, next.y - cur.y));
    if (Math.abs(cosine) > 0.72) return fail('flat');
  }
  return { area, short, long, ratio, length: len };
}

/** Solve nx*x + ny*y = c for two lines. */
function intersect(a, b) {
  const det = a.nx * b.ny - a.ny * b.nx;
  if (Math.abs(det) < 1e-6) return null;
  return {
    x: (a.c * b.ny - b.c * a.ny) / det,
    y: (a.nx * b.c - b.nx * a.c) / det,
  };
}

/**
 * Snap each side of the rectangle onto the gradient it was derived from.
 *
 * The rectangle comes from a hull of thresholded edges, so it can sit a couple
 * of pixels outside the printed border. Each side is sampled along its length,
 * searches a few pixels either way for the strongest gradient aligned with it,
 * fits a line through those hits, and the four fitted lines are intersected for
 * precise corners. Coverage says how much of each side was actually found.
 */
function refineBorder(quad, grad, w, h, search = 3) {
  const { gx, gy, threshold } = grad;
  const lines = [];
  const coverages = [];
  for (let edge = 0; edge < 4; edge++) {
    const a = quad[edge];
    const b = quad[(edge + 1) % 4];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < 8) return null;
    const ux = (b.x - a.x) / length;
    const uy = (b.y - a.y) / length;
    const nx = -uy;
    const ny = ux;
    const hits = [];
    let covered = 0;
    for (let j = 0; j < 24; j++) {
      // Stay off the corners: the side under test is the straight part.
      const t = 0.06 + 0.88 * (j / 23);
      const px = a.x + (b.x - a.x) * t;
      const py = a.y + (b.y - a.y) * t;
      let best = 0;
      let bx = px;
      let by = py;
      for (let d = -search; d <= search; d++) {
        const x = Math.round(px + nx * d);
        const y = Math.round(py + ny * d);
        if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
        const p = y * w + x;
        const aligned = Math.abs(gx[p] * nx + gy[p] * ny);
        const magnitude = Math.hypot(gx[p], gy[p]);
        // Only a gradient that points across the border counts; a line of
        // artwork running along it is not evidence of an edge.
        const strength = aligned / (magnitude + 1) > 0.66 ? aligned - Math.abs(d) * 0.6 : 0;
        if (strength > best) {
          best = strength;
          bx = x;
          by = y;
        }
      }
      if (best > threshold * 0.47) {
        covered++;
        hits.push({ t: (t - 0.5) * length, d: (bx - px) * nx + (by - py) * ny, w: Math.min(90, best) });
      }
    }
    coverages.push(covered / 24);
    let offset = 0;
    let slope = 0;
    if (hits.length >= 10) {
      let sw = 0, st = 0, sd = 0, stt = 0, std = 0;
      for (const p of hits) {
        sw += p.w;
        st += p.t * p.w;
        sd += p.d * p.w;
        stt += p.t * p.t * p.w;
        std += p.t * p.d * p.w;
      }
      const den = sw * stt - st * st;
      if (Math.abs(den) > 1e-6) {
        // A printed border is straight, so a large slope means one stray
        // gradient is pulling the fit; clamp it rather than believe it.
        slope = Math.max(-0.12, Math.min(0.12, (sw * std - st * sd) / den));
        offset = (sd - slope * st) / sw;
      }
    }
    const vx = ux + slope * nx;
    const vy = uy + slope * ny;
    const norm = Math.hypot(vx, vy) || 1;
    const lnx = -vy / norm;
    const lny = vx / norm;
    const cx = (a.x + b.x) / 2 + nx * offset;
    const cy = (a.y + b.y) / 2 + ny * offset;
    lines.push({ nx: lnx, ny: lny, c: lnx * cx + lny * cy });
  }
  const corners = [];
  for (let i = 0; i < 4; i++) {
    const point = intersect(lines[(i + 3) % 4], lines[i]);
    if (!point) return null;
    corners.push(point);
  }
  return {
    quad: corners,
    coverage: coverages.reduce((sum, c) => sum + c, 0) / 4,
    weakest: Math.min(...coverages),
  };
}

/** Printed cards are busy inside; a blank wall or a sleeve is not. */
function insideTexture(quad, gray, grad, w, h) {
  let sum = 0;
  let square = 0;
  let count = 0;
  let edges = 0;
  for (let j = 1; j < 13; j++) {
    for (let i = 1; i < 9; i++) {
      const u = i / 9;
      const v = j / 13;
      const px = (1 - v) * ((1 - u) * quad[0].x + u * quad[1].x) + v * ((1 - u) * quad[3].x + u * quad[2].x);
      const py = (1 - v) * ((1 - u) * quad[0].y + u * quad[1].y) + v * ((1 - u) * quad[3].y + u * quad[2].y);
      const x = Math.max(0, Math.min(w - 1, Math.round(px)));
      const y = Math.max(0, Math.min(h - 1, Math.round(py)));
      const p = y * w + x;
      const value = gray[p];
      sum += value;
      square += value * value;
      count++;
      if (grad.mag[p] > grad.threshold) edges++;
    }
  }
  const mean = sum / count;
  return {
    contrast: Math.sqrt(Math.max(0, square / count - mean * mean)),
    edgeDensity: edges / count,
  };
}

// ---------------------------------------------------------------- line path
// Connected components merge a card with whatever its edges touch — measured:
// a 75x106 card came back as a 105x130 rectangle around the card *and* the
// plant behind it, which is too loose to hash. A card's sides are long straight
// lines, though, and a Hough accumulator finds those regardless of what they
// touch. This is the other half of quickdraw.cards' detector for that reason.

const HOUGH_BINS = 180;   // half a degree per bin
const HOUGH_RHO = 1.5;    // pixels per rho step
const PARALLEL_TOL = 0.12;   // radians; ~7 degrees, enough for perspective
const MAX_LINES = 14;        // top lines kept; quad assembly is quadratic

/** Straight lines through strong gradients, strongest first. */
function houghLines(grad, w, h) {
  const { gx, gy, mag, threshold } = grad;
  const diag = Math.ceil(Math.hypot(w, h));
  const rhos = Math.ceil((2 * diag) / HOUGH_RHO) + 1;
  const cos = new Float32Array(HOUGH_BINS);
  const sin = new Float32Array(HOUGH_BINS);
  for (let a = 0; a < HOUGH_BINS; a++) {
    const angle = (a * Math.PI) / HOUGH_BINS;
    cos[a] = Math.cos(angle);
    sin[a] = Math.sin(angle);
  }
  const accumulator = new Uint16Array(HOUGH_BINS * rhos);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const p = y * w + x;
      if (mag[p] < threshold * 0.9) continue;
      const gradientAngle = Math.atan2(gy[p], gx[p]);
      // The line runs across its gradient, so it sits 90 degrees off it.
      let lineAngle = gradientAngle + Math.PI / 2;
      if (lineAngle < 0) lineAngle += Math.PI;
      if (lineAngle >= Math.PI) lineAngle -= Math.PI;
      const centre = Math.round((lineAngle * HOUGH_BINS) / Math.PI) % HOUGH_BINS;
      const weight = 1 + Math.min(3, Math.floor(mag[p] / 35));
      for (let d = -1; d <= 1; d++) {
        const a = (centre + d + HOUGH_BINS) % HOUGH_BINS;
        const r = Math.round((x * cos[a] + y * sin[a] + diag) / HOUGH_RHO);
        if (r >= 0 && r < rhos) accumulator[a * rhos + r] += weight;
      }
    }
  }
  const minimum = Math.max(10, Math.round(Math.min(w, h) * 0.06));
  const peaks = [];
  for (let a = 0; a < HOUGH_BINS; a++) {
    for (let r = 2; r < rhos - 2; r++) {
      const at = a * rhos + r;
      const votes = accumulator[at];
      if (votes < minimum) continue;
      if (votes < accumulator[at - 1] || votes <= accumulator[at + 1]) continue;
      if (a > 0 && votes < accumulator[at - rhos]) continue;
      if (a < HOUGH_BINS - 1 && votes < accumulator[at + rhos]) continue;
      peaks.push({ a, r, votes });
    }
  }
  peaks.sort((p, q) => q.votes - p.votes);
  const lines = [];
  for (const peak of peaks) {
    const nx = cos[peak.a];
    const ny = sin[peak.a];
    const c = peak.r * HOUGH_RHO - diag;
    // One physical line collects votes in neighbouring bins; keep only the
    // strongest description of each.
    if (lines.some(l => Math.abs(l.nx * nx + l.ny * ny) > 0.985 && Math.abs(l.c - c) < 6)) continue;
    lines.push({ nx, ny, c, votes: peak.votes });
    if (lines.length >= MAX_LINES) break;
  }
  return lines;
}

/** Angle between two lines, folded into 0..90 degrees. */
function lineAngleGap(a, b) {
  let d = Math.acos(Math.max(-1, Math.min(1, a.nx * b.nx + a.ny * b.ny)));
  if (d > Math.PI / 2) d = Math.PI - d;
  return d;
}

/** Cheap overlap test for two quads, by bounding box. */
function quadOverlap(a, b) {
  const box = q => {
    const xs = q.map(p => p.x || p[0]);
    const ys = q.map(p => p.y || p[1]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  const A = box(a);
  const B = box(b);
  const w = Math.max(0, Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0));
  const h = Math.max(0, Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0));
  const inter = w * h;
  const areaA = (A.x1 - A.x0) * (A.y1 - A.y0);
  const areaB = (B.x1 - B.x0) * (B.y1 - B.y0);
  return inter / Math.max(1, areaA + areaB - inter);
}

/** Quads formed by two near-parallel pairs of detected lines. */
function quadsFromLines(lines, w, h, minShort) {
  const found = [];
  const n = lines.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (lineAngleGap(lines[i], lines[j]) > PARALLEL_TOL) continue;
      for (let k = 0; k < n; k++) {
        if (k === i || k === j) continue;
        if (Math.abs(lineAngleGap(lines[i], lines[k]) - Math.PI / 2) > PARALLEL_TOL) continue;
        for (let l = k + 1; l < n; l++) {
          if (l === i || l === j) continue;
          if (lineAngleGap(lines[k], lines[l]) > PARALLEL_TOL) continue;
          const corners = [
            intersect(lines[i], lines[k]),
            intersect(lines[i], lines[l]),
            intersect(lines[j], lines[k]),
            intersect(lines[j], lines[l]),
          ];
          if (corners.some(p => !p || !isFinite(p.x) || !isFinite(p.y))) continue;
          const quad = clampQuad(orderQuad(corners), w, h);
          if (!quadShape(quad, w, h, minShort)) continue;
          found.push({
            quad,
            votes: lines[i].votes + lines[j].votes + lines[k].votes + lines[l].votes,
          });
        }
      }
    }
  }
  // Many line combinations describe the same card; keep the best supported
  // rectangle from each region.
  found.sort((a, b) => b.votes - a.votes);
  const unique = [];
  for (const cand of found) {
    if (unique.some(u => quadOverlap(u.quad, cand.quad) > 0.55)) continue;
    unique.push(cand);
    if (unique.length >= 6) break;
  }
  return unique;
}

/**
 * Card quads found by border evidence, best first, in source pixels.
 * An empty array is a normal answer: no rectangle in this frame.
 */
export function detectCardQuads(source, options = {}) {
  try {
    const frame = readFrame(source, options.maxEdge || MAX_EDGE);
    if (!frame) return [];
    const { gray, width: w, height: h, scaleX, scaleY } = frame;
    const grad = gradients(gray, w, h);
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < mask.length; i++) mask[i] = grad.mag[i] > grad.threshold ? 1 : 0;
    const closed = closeMask(mask, w, h);
    const minShort = options.minShort || MIN_SHORT;
    const minCoverage = options.minCoverage != null ? options.minCoverage : 0.42;
    const minWeakest = options.minWeakest != null ? options.minWeakest : 0.25;
    const minContrast = options.minContrast != null ? options.minContrast : 6;
    const maxArea = options.maxArea != null ? options.maxArea : MAX_AREA_FRACTION;
    // Diagnostics for tuning against real frames: pass an object and it is
    // filled with the threshold in use and the stage each blob stopped at.
    const stats = options.stats;
    const note = key => { if (stats) stats[key] = (stats[key] || 0) + 1; };
    if (stats) {
      stats.threshold = Math.round(grad.threshold * 10) / 10;
      stats.size = `${w}x${h}`;
    }
    // Two ways to propose the same rectangle, kept because they fail in
    // different scenes: components find an enclosed contour, lines survive
    // being merged with whatever the card's edges touch.
    const candidates = [];
    const blobs = components(closed, w, h);
    if (stats) stats.blobs = blobs.length;
    for (const blob of blobs) {
      if (stats) {
        if (!stats.areas) stats.areas = [];
        if (stats.areas.length < 12) {
          stats.areas.push([blob.maxx - blob.minx, blob.maxy - blob.miny, blob.count]);
        }
      }
      const hull = convexHull(blob.points);
      if (hull.length < 4) { note('hull'); continue; }
      const rect = minimumRectangle(hull);
      if (!rect) { note('rect'); continue; }
      const ordered = clampQuad(orderQuad(rect), w, h);
      if (!quadShape(ordered, w, h, minShort, maxArea, why => note(`shape:${why}`))) continue;
      candidates.push({ quad: ordered, votes: 0, source: 'component' });
    }
    const lines = houghLines(grad, w, h);
    if (stats) stats.lines = lines.length;
    for (const cand of quadsFromLines(lines, w, h, minShort)) {
      candidates.push({ quad: cand.quad, votes: cand.votes, source: 'lines' });
    }
    if (stats) stats.candidates = candidates.length;

    const found = [];
    for (const cand of candidates) {
      // Snap the sides onto the gradient they came from when there is enough
      // evidence to trust the fit; otherwise keep the proposal as it is and
      // let the hash decide whether it is a card.
      const border = refineBorder(cand.quad, grad, w, h, 4);
      let quad = cand.quad;
      if (border && border.coverage >= 0.55) {
        const snapped = clampQuad(orderQuad(border.quad), w, h);
        if (quadShape(snapped, w, h, minShort, maxArea)) quad = snapped;
      }
      const texture = insideTexture(quad, gray, grad, w, h);
      if (texture.contrast < minContrast) { note('texture'); continue; }   // blank surface, nothing printed
      const coverage = border ? border.coverage : 0;
      if (cand.source === 'component' && coverage < minCoverage) { note('border'); continue; }
      const score = coverage * 0.7 + Math.min(1, texture.edgeDensity / 0.25) * 0.3;
      note('accepted');
      found.push({
        quad,
        points: quad.map(p => [p.x * scaleX, p.y * scaleY]),
        confidence: Math.round(Math.min(0.99, Math.max(0.35, score)) * 100),
        source: 'edges',
        coverage,
      });
    }
    // Same card proposed twice (a component and the lines through it): keep the
    // one with more support.
    found.sort((a, b) => (b.coverage || 0) - (a.coverage || 0) || b.confidence - a.confidence);
    const deduped = [];
    for (const cand of found) {
      if (deduped.some(d => quadOverlap(d.quad, cand.quad) > 0.55)) continue;
      deduped.push(cand);
    }
    found.length = 0;
    found.push(...deduped);
    found.sort((a, b) => b.confidence - a.confidence);
    return found.slice(0, 3);
  } catch (e) {
    if (options.stats) options.stats.error = String(e);
    return [];   // a proposal source must never break the scanner
  }
}
