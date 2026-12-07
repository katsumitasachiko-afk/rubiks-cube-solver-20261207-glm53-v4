// Axis Orchard: an original, deterministic, dependency-free two-phase search.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const FACES = 'URFDLB';
const NORMAL = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const RIGHT = [[1, 0, 0], [0, 0, -1], [1, 0, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
const DOWN = [[0, 0, 1], [0, -1, 0], [0, -1, 0], [0, 0, -1], [0, -1, 0], [0, -1, 0]];
const CORNERS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
const SOLVED = [...FACES].map(f => f.repeat(9)).join('');
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const stickerKey = (p, n) => p.join(',') + '/' + n.join(',');
const stickers = [];
const stickerIndex = new Map();
for (let f = 0; f < 6; f++) {
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    const p = NORMAL[f].map((v, k) => v + (col - 1) * RIGHT[f][k] + (row - 1) * DOWN[f][k]);
    stickerIndex.set(stickerKey(p, NORMAL[f]), stickers.length);
    stickers.push({ p, n: NORMAL[f] });
  }
}
function slots(names) {
  return names.map(name => {
    const normals = [...name].map(f => NORMAL[FACES.indexOf(f)]);
    const p = [0, 1, 2].map(k => normals.reduce((s, n) => s + n[k], 0));
    return normals.map(n => stickerIndex.get(stickerKey(p, n)));
  });
}
const cornerSlots = slots(CORNERS), edgeSlots = slots(EDGES);

export function decode(text) {
  const s = text.trim();
  if (!/^[URFDLB]{54}$/.test(s)) throw new Error('Expected 54 URFDLB facelets');
  for (let f = 0; f < 6; f++) if (s[f * 9 + 4] !== FACES[f]) throw new Error('Incorrect centre');
  const cube = { cp: [], co: [], ep: [], eo: [] };
  for (const [names, positions, perm, ori] of [
    [CORNERS, cornerSlots, cube.cp, cube.co], [EDGES, edgeSlots, cube.ep, cube.eo],
  ]) {
    for (const pos of positions) {
      let found = false;
      for (let piece = 0; piece < names.length && !found; piece++) {
        for (let o = 0; o < pos.length; o++) {
          if ([...names[piece]].every((c, k) => s[pos[(k + o) % pos.length]] === c)) {
            perm.push(piece); ori.push(o); found = true; break;
          }
        }
      }
      if (!found) throw new Error('Unrecognized cubie');
    }
    if (new Set(perm).size !== names.length) throw new Error('Duplicate cubie');
  }
  const parity = a => a.reduce((p, v, i) => p + a.slice(i + 1).filter(w => v > w).length, 0) % 2;
  if (cube.co.reduce((a, b) => a + b, 0) % 3 || cube.eo.reduce((a, b) => a + b, 0) % 2 || parity(cube.cp) !== parity(cube.ep)) {
    throw new Error('Unreachable cube');
  }
  return cube;
}

function encode(cube) {
  const out = [...SOLVED];
  for (const [names, positions, perm, ori] of [
    [CORNERS, cornerSlots, cube.cp, cube.co], [EDGES, edgeSlots, cube.ep, cube.eo],
  ]) {
    for (let p = 0; p < positions.length; p++) {
      for (let k = 0; k < positions[p].length; k++) out[positions[p][(k + ori[p]) % positions[p].length]] = names[perm[p]][k];
    }
  }
  return out.join('');
}

const faceletTurns = NORMAL.map(n => {
  const turn = [];
  function clockwise(v) {
    const c = cross(n, v), along = dot(n, v);
    return n.map((x, k) => along * x - c[k]);
  }
  for (let from = 0; from < 54; from++) {
    const s = stickers[from];
    const to = dot(s.p, n) === 1 ? stickerIndex.get(stickerKey(clockwise(s.p), clockwise(s.n))) : from;
    turn[to] = from;
  }
  return turn;
});

export const MOVES = [];
for (let face = 0; face < 6; face++) {
  let s = [...SOLVED];
  for (let power = 0; power < 3; power++) {
    s = faceletTurns[face].map(i => s[i]);
    MOVES.push(decode(s.join('')));
  }
}

export function turn(cube, m) {
  const move = MOVES[m];
  return {
    cp: move.cp.map(p => cube.cp[p]),
    co: move.cp.map((p, k) => (cube.co[p] + move.co[k]) % 3),
    ep: move.ep.map(p => cube.ep[p]),
    eo: move.ep.map((p, k) => cube.eo[p] ^ move.eo[k]),
  };
}
export function replay(cube, moves) {
  for (const m of moves) cube = turn(cube, m);
  return cube;
}
export const solved = cube => encode(cube) === SOLVED;
export const moveName = m => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

function inverse(cube) {
  const result = { cp: [], co: [], ep: [], eo: [] };
  for (let p = 0; p < 8; p++) { result.cp[cube.cp[p]] = p; result.co[cube.cp[p]] = (3 - cube.co[p]) % 3; }
  for (let p = 0; p < 12; p++) { result.ep[cube.ep[p]] = p; result.eo[cube.ep[p]] = cube.eo[p]; }
  return result;
}
const inverseMove = m => 3 * ((m / 3) | 0) + 2 - m % 3;
const rotations = [0, 1, 2].map(axis => {
  function rotate(v) {
    for (let i = 0; i < axis; i++) v = [v[1], v[2], v[0]];
    return v;
  }
  const faceMap = NORMAL.map(n => NORMAL.findIndex(v => dot(v, rotate(n)) === 1));
  const back = [];
  faceMap.forEach((f, i) => { back[f] = i; });
  const destinations = stickers.map(s => stickerIndex.get(stickerKey(rotate(s.p), rotate(s.n))));
  return { faceMap, back, destinations };
});
function rotated(cube, rotation) {
  const s = encode(cube), out = [];
  for (let from = 0; from < 54; from++) out[rotation.destinations[from]] = FACES[rotation.faceMap[FACES.indexOf(s[from])]];
  return decode(out.join(''));
}

function popcount(v) {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}
function rank(a, start = 0, size = a.length, subtract = 0) {
  let value = 0, used = 0;
  for (let i = 0; i < size; i++) {
    const v = a[start + i] - subtract;
    value = value * (size - i) + v - popcount(used & ((1 << v) - 1));
    used |= 1 << v;
  }
  return value;
}
const factorial = [1];
for (let n = 1; n <= 12; n++) factorial[n] = factorial[n - 1] * n;
function unrank(value, n) {
  const left = Array.from({ length: n }, (_, i) => i), out = [];
  for (let k = n - 1; k >= 0; k--) {
    const digit = Math.floor(value / factorial[k]);
    value %= factorial[k];
    out.push(left.splice(digit, 1)[0]);
  }
  return out;
}
const P2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const p2Set = new Set(P2);
const SLICE_MASKS = [0xf00];
for (let mask = 0; mask < 4096; mask++) if (mask !== 0xf00 && popcount(mask) === 4) SLICE_MASKS.push(mask);
const maskRank = new Int16Array(4096).fill(-1);
SLICE_MASKS.forEach((mask, i) => { maskRank[mask] = i; });
const twistCoord = c => c.co.slice(0, 7).reduceRight((x, v) => x * 3 + v, 0);
const flipCoord = c => c.eo.slice(0, 11).reduceRight((x, v) => x * 2 + v, 0);
const sliceCoord = c => maskRank[c.ep.reduce((x, v, i) => x | (v >= 8 ? 1 << i : 0), 0)];

function orientationTransitions(count, radix, length, field) {
  const table = new Uint16Array(count * 18);
  for (let code = 0; code < count; code++) {
    let v = code, sum = 0;
    const a = [];
    for (let i = 0; i < length - 1; i++) { a.push(v % radix); sum += v % radix; v = Math.floor(v / radix); }
    a.push((radix - sum % radix) % radix);
    for (let m = 0; m < 18; m++) {
      const perm = field === 'co' ? MOVES[m].cp : MOVES[m].ep;
      let next = 0;
      for (let i = length - 2; i >= 0; i--) next = next * radix + (a[perm[i]] + MOVES[m][field][i]) % radix;
      table[code * 18 + m] = next;
    }
  }
  return table;
}

function permutationTransitions(n, moves, field, offset = 0) {
  const table = new Uint16Array(factorial[n] * moves.length);
  for (let code = 0; code < factorial[n]; code++) {
    const a = unrank(code, n);
    for (let k = 0; k < moves.length; k++) {
      const p = MOVES[moves[k]][field];
      const b = Array.from({ length: n }, (_, i) => a[p[i + offset] - offset]);
      table[code * moves.length + k] = rank(b);
    }
  }
  return table;
}

function distances(a, na, b, nb, width) {
  const distance = new Uint8Array(na * nb).fill(255);
  const queue = new Uint32Array(na * nb);
  let read = 0, write = 1;
  distance[0] = 0;
  while (read < write) {
    const state = queue[read++], ai = Math.floor(state / nb) * width, bi = (state % nb) * width;
    const nextDistance = distance[state] + 1;
    for (let m = 0; m < width; m++) {
      const next = a[ai + m] * nb + b[bi + m];
      if (distance[next] === 255) { distance[next] = nextDistance; queue[write++] = next; }
    }
  }
  return distance;
}

// Reduce (corner twist, slice occupancy) by the 16 spatial symmetries
// preserving the U/D axis. Edge flip is carried in the representative's frame.
// Distances through depth eight are exact; undiscovered states have bound nine.
function phaseOneProjection(twist, flip, slice) {
  const coSym = new Uint16Array(16 * 2187), eoSym = new Uint16Array(16 * 2048);
  const slSym = new Uint16Array(16 * 495), eoDelta = new Uint16Array(16 * 495);
  const positions = names => names.map(name => [0, 1, 2].map(k => [...name].reduce((sum, f) => sum + NORMAL[FACES.indexOf(f)][k], 0)));
  const cpos = positions(CORNERS), epos = positions(EDGES);
  for (let s = 0; s < 16; s++) {
    function transform(v) {
      let [x, y, z] = v;
      if (s & 4) x = -x;
      if (s & 8) y = -y;
      for (let k = 0; k < (s & 3); k++) [x, z] = [z, -x];
      return [x, y, z];
    }
    const map = list => list.map(v => { const t = transform(v); return list.findIndex(w => w.every((x, k) => x === t[k])); });
    const cm = map(cpos), em = map(epos), sign = ((s & 4) === 0) === ((s & 8) === 0) ? 1 : 2;
    for (let code = 0; code < 2187; code++) {
      let value = code, sum = 0;
      const a = [], b = [];
      for (let i = 0; i < 7; i++) { a[i] = value % 3; sum += a[i]; value = Math.floor(value / 3); }
      a[7] = (3 - sum % 3) % 3;
      for (let i = 0; i < 8; i++) b[cm[i]] = a[i] * sign % 3;
      coSym[s * 2187 + code] = b.slice(0, 7).reduceRight((x, v) => x * 3 + v, 0);
    }
    for (let code = 0; code < 2048; code++) {
      let result = 0;
      for (let i = 0; i < 12; i++) {
        const bit = i === 11 ? popcount(code) % 2 : (code >>> i) & 1;
        if (bit && em[i] < 11) result |= 1 << em[i];
      }
      eoSym[s * 2048 + code] = result;
    }
    for (let sl = 0; sl < 495; sl++) {
      let mask = 0;
      for (let i = 0; i < 12; i++) if (SLICE_MASKS[sl] & (1 << i)) mask |= 1 << em[i];
      slSym[s * 495 + sl] = maskRank[mask];
      eoDelta[s * 495 + sl] = s & 1 ? (mask ^ 0xf00) & 2047 : 0;
    }
  }
  const classes = new Int32Array(2187 * 495).fill(-1), representatives = [], stabilizers = [];
  for (let state = 0; state < classes.length; state++) {
    if (classes[state] !== -1) continue;
    const co = Math.floor(state / 495), sl = state % 495, cl = representatives.length;
    representatives.push(state);
    let stabilizer = 0;
    for (let s = 0; s < 16; s++) {
      const other = coSym[s * 2187 + co] * 495 + slSym[s * 495 + sl];
      classes[other] = cl;
      if (other === state) stabilizer |= 1 << s;
    }
    stabilizers.push(stabilizer);
  }
  const canonical = new Uint32Array(classes.length);
  for (let state = 0; state < classes.length; state++) {
    const co = Math.floor(state / 495), sl = state % 495, cl = classes[state];
    for (let s = 0; s < 16; s++) {
      if (coSym[s * 2187 + co] * 495 + slSym[s * 495 + sl] === representatives[cl]) {
        canonical[state] = cl * 16 + s; break;
      }
    }
  }
  const classMoves = new Uint32Array(representatives.length * 18), moveDelta = new Uint16Array(classMoves.length);
  for (let cl = 0; cl < representatives.length; cl++) {
    const co = Math.floor(representatives[cl] / 495), sl = representatives[cl] % 495;
    for (let m = 0; m < 18; m++) {
      const nextSl = slice[sl * 18 + m], next = twist[co * 18 + m] * 495 + nextSl;
      const code = canonical[next];
      classMoves[cl * 18 + m] = code;
      moveDelta[cl * 18 + m] = eoDelta[(code & 15) * 495 + nextSl];
    }
  }
  const distance = new Uint8Array(representatives.length * 2048).fill(255);
  const queue = new Uint32Array(1000000);
  const maximumDepth = 8;
  distance[0] = 0;
  let read = 0, write = 1, discovered = 1;
  while (read < write) {
    const state = queue[read++], cl = state >>> 11, eo = state & 2047, nextDistance = distance[state] + 1;
    const ci = cl * 18, ei = eo * 18;
    for (let m = 0; m < 18; m++) {
      const code = classMoves[ci + m], sy = code & 15, nextClass = code >>> 4;
      const nextEo = eoSym[sy * 2048 + flip[ei + m]] ^ moveDelta[ci + m];
      const next = nextClass * 2048 + nextEo;
      if (distance[next] !== 255) continue;
      distance[next] = nextDistance; discovered++;
      if (nextDistance < maximumDepth) queue[write++] = next;
      if (stabilizers[nextClass] !== 1) {
        const repSl = representatives[nextClass] % 495;
        for (let s = 1; s < 16; s++) {
          if (!(stabilizers[nextClass] & (1 << s))) continue;
          const other = nextClass * 2048 + (eoSym[s * 2048 + nextEo] ^ eoDelta[s * 495 + repSl]);
          if (distance[other] === 255) {
            distance[other] = nextDistance; discovered++;
            if (nextDistance < maximumDepth) queue[write++] = other;
          }
        }
      }
      if (write >= queue.length) throw new Error('Phase-one frontier capacity exceeded');
    }
  }
  for (let i = 0; i < distance.length; i++) if (distance[i] === 255) distance[i] = maximumDepth + 1;
  return { distance, canonical, eoSym, eoDelta, maximumDepth, classes: representatives.length, queued: write, discovered };
}

let tables;
export function initialize() {
  if (tables) return tables;
  const twist = orientationTransitions(2187, 3, 8, 'co');
  const flip = orientationTransitions(2048, 2, 12, 'eo');
  const slice = new Uint16Array(495 * 18);
  for (let s = 0; s < 495; s++) for (let m = 0; m < 18; m++) {
    let next = 0;
    for (let i = 0; i < 12; i++) if (SLICE_MASKS[s] & (1 << MOVES[m].ep[i])) next |= 1 << i;
    slice[s * 18 + m] = maskRank[next];
  }
  const corner = permutationTransitions(8, Array.from({ length: 18 }, (_, i) => i), 'cp');
  const corner2 = new Uint16Array(40320 * 10);
  for (let c = 0; c < 40320; c++) for (let k = 0; k < 10; k++) corner2[c * 10 + k] = corner[c * 18 + P2[k]];
  const edge2 = permutationTransitions(8, P2, 'ep');
  const slice2 = permutationTransitions(4, P2, 'ep', 8);
  tables = {
    twist, flip, slice, corner, corner2, edge2, slice2,
    twistSlice: distances(twist, 2187, slice, 495, 18),
    flipSlice: distances(flip, 2048, slice, 495, 18),
    twistFlip: distances(twist, 2187, flip, 2048, 18),
    cornerSlice: distances(corner2, 40320, slice2, 24, 10),
    edgeSlice: distances(edge2, 40320, slice2, 24, 10),
    phaseOne: phaseOneProjection(twist, flip, slice),
  };
  return tables;
}

// Adjacent opposite faces commute; retain just U D, R L, F B.
const allowed = (face, last) => face !== last && face !== last - 3;

export function search(root, incumbent, budget, firstOnly) {
  const t = initialize();
  const p = t.phaseOne;
  const strongBound = (co, eo, sl) => {
    const code = p.canonical[co * 495 + sl], sy = code & 15;
    return p.distance[(code >>> 4) * 2048 + (p.eoSym[sy * 2048 + eo] ^ p.eoDelta[sy * 495 + sl])];
  };
  let work = 0, stopped = false, answer = null, bound = incumbent;
  let work2 = 0, endpoints = 0, reachedDepth = 0;
  const path1 = [], path2 = [];
  const edgeStack = new Uint8Array(18 * 12);
  edgeStack.set(root.ep);
  function dfs2(c, e, s, remaining, last, depth) {
    if (remaining === 0) return c === 0 && e === 0 && s === 0;
    const ci = c * 10, ei = e * 10, si = s * 10;
    for (let k = 0; k < 10; k++) {
      const m = P2[k], face = (m / 3) | 0;
      if (!allowed(face, last)) continue;
      if (++work > budget) { stopped = true; return false; }
      work2++;
      const nc = t.corner2[ci + k], ne = t.edge2[ei + k], ns = t.slice2[si + k];
      if (t.cornerSlice[nc * 24 + ns] >= remaining || t.edgeSlice[ne * 24 + ns] >= remaining) continue;
      path2[depth] = m;
      if (dfs2(nc, ne, ns, remaining - 1, face, depth + 1)) return true;
      if (stopped) return false;
    }
    return false;
  }
  function finish(c, depth, last) {
    if (depth && p2Set.has(path1[depth - 1])) return;
    endpoints++;
    const e = rank(edgeStack, depth * 12, 8), s = rank(edgeStack, depth * 12 + 8, 4, 8);
    const lower = Math.max(t.cornerSlice[c * 24 + s], t.edgeSlice[e * 24 + s]);
    for (let length = lower; length <= Math.min(18, bound - depth - 1); length++) {
      if (dfs2(c, e, s, length, last, 0)) {
        answer = path1.slice(0, depth).concat(path2.slice(0, length));
        bound = answer.length;
        if (firstOnly) stopped = true;
        break;
      }
      if (stopped) break;
    }
  }
  function dfs1(co, eo, sl, cp, remaining, last, depth) {
    if (remaining === 0) { if (co === 0 && eo === 0 && sl === 0) finish(cp, depth, last); return; }
    const ci = co * 18, ei = eo * 18, si = sl * 18, pi = cp * 18;
    for (let face = 0; face < 6; face++) {
      if (!allowed(face, last)) continue;
      for (let power = 0; power < 3; power++) {
        if (++work > budget) { stopped = true; return; }
        const m = face * 3 + power;
        const nc = t.twist[ci + m], ne = t.flip[ei + m], ns = t.slice[si + m];
        if (remaining <= p.maximumDepth + 1 && (t.twistSlice[nc * 495 + ns] >= remaining || t.flipSlice[ne * 495 + ns] >= remaining ||
            t.twistFlip[nc * 2048 + ne] >= remaining || strongBound(nc, ne, ns) >= remaining)) continue;
        const src = depth * 12, dst = src + 12, perm = MOVES[m].ep;
        for (let i = 0; i < 12; i++) edgeStack[dst + i] = edgeStack[src + perm[i]];
        path1[depth] = m;
        dfs1(nc, ne, ns, t.corner[pi + m], remaining - 1, face, depth + 1);
        if (stopped) return;
      }
    }
  }
  const co = twistCoord(root), eo = flipCoord(root), sl = sliceCoord(root), cp = rank(root.cp);
  const lower = strongBound(co, eo, sl);
  const maximum = firstOnly ? 12 : Math.min(15, incumbent - 1);
  for (let depth = lower; depth <= Math.min(maximum, bound - 1) && work < budget; depth++) {
    reachedDepth = depth;
    dfs1(co, eo, sl, cp, depth, -1, 0);
    if (stopped) break;
  }
  return { moves: answer, work, work2, endpoints, reachedDepth };
}

export function solve(root) {
  if (solved(root)) return [];
  let remaining = 45_000_000;
  let r = search(root, 31, 3000000, true);
  remaining -= r.work;
  let result = r.moves;
  if (!result) {
    r = search(root, 31, 30000000, true);
    remaining -= r.work;
    result = r.moves;
  }
  if (!result) throw new Error('Initial solution budget exhausted');
  const views = [];
  for (const rotation of rotations) {
    const view = rotated(root, rotation);
    for (let side = 0; side < 2; side++) {
      views.push({ cube: side ? inverse(view) : view, rotation, side });
      if (result.length <= 14) break;
      if (remaining <= 0) break;
      const r = search(side ? inverse(view) : view, result.length, Math.min(4_500_000, remaining), false);
      remaining -= r.work;
      const improved = r.moves;
      if (improved) {
        const sequence = side ? improved.slice().reverse().map(inverseMove) : improved;
        result = sequence.map(m => rotation.back[(m / 3) | 0] * 3 + m % 3);
      }
    }
  }
  // A move on the left becomes a move at the solution's right. This changes
  // which two-phase decomposition is easy to find, while preserving correctness.
  for (const { cube, rotation, side } of views) {
    const preMoves = [3, 5, 6, 8, 12, 14, 15, 17].map(m => [m]);
    for (const pre of preMoves) {
      if (result.length <= 14) break;
      if (remaining <= 0) break;
      const shifted = inverse(replay(inverse(cube), pre.slice().reverse().map(inverseMove)));
      const r = search(shifted, result.length + 1, Math.min(300_000, remaining), false);
      remaining -= r.work;
      const found = r.moves;
      if (!found) continue;
      let sequence = simplify(found.concat(pre));
      if (side) sequence = sequence.reverse().map(inverseMove);
      sequence = sequence.map(m => rotation.back[(m / 3) | 0] * 3 + m % 3);
      if (sequence.length < result.length) result = sequence;
    }
  }
  // Second pass over the same views, using the current best result as incumbent.
  if (result.length > 14 && remaining > 0) {
    for (const { cube, rotation, side } of views) {
      if (result.length <= 14) break;
      if (remaining <= 0) break;
      const r = search(cube, result.length, Math.min(2_000_000, remaining), false);
      remaining -= r.work;
      const improved = r.moves;
      if (improved) {
        const sequence = side ? improved.slice().reverse().map(inverseMove) : improved;
        result = sequence.map(m => rotation.back[(m / 3) | 0] * 3 + m % 3);
      }
    }
  }
  if (!solved(replay(root, result))) throw new Error('Internal replay failed');
  return result;
}

function simplify(moves) {
  const out = [];
  for (const m of moves) {
    const face = (m / 3) | 0;
    let i = out.length - 1;
    while (i >= 0 && ((out[i] / 3) | 0) !== face && Math.abs(((out[i] / 3) | 0) - face) === 3) i--;
    if (i >= 0 && ((out[i] / 3) | 0) === face) {
      const power = (out[i] % 3 + m % 3 + 2) % 4;
      if (power === 0) out.splice(i, 1);
      else out[i] = face * 3 + power - 1;
    } else out.push(m);
  }
  return out;
}

function main() {
  process.umask(0o022);
  const input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const ids = readdirSync(input, { withFileTypes: true }).filter(d => d.isDirectory() && /^i\d{3}$/.test(d.name)).map(d => d.name).sort();
  initialize();
  for (const id of ids) {
    const cube = decode(readFileSync(join(input, id, 'cube.txt'), 'utf8'));
    const moves = solve(cube);
    mkdirSync(join(output, id), { recursive: true, mode: 0o755 });
    writeFileSync(join(output, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n', { mode: 0o644 });
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
