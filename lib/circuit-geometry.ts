// Geometry for the 3D hero circuit, built from the same SVG path as the flat
// card so the two always match. Pure maths, no DOM: the WebGL side only uploads
// what this returns.

export type Vec2 = [number, number];
export type MeshData = { positions: Float32Array; normals: Float32Array; colors: Float32Array; indices: Uint16Array };
export type Rgba = [number, number, number, number];

/** Points along an absolute M / L / Q / Z path, curves split finely. */
export function flattenPath(d: string, curveSteps = 24): Vec2[] {
  const tokens = d.match(/[a-z]|-?\d*\.?\d+/gi) ?? [];
  const points: Vec2[] = [];
  let index = 0;
  let command = '';
  const read = () => Number(tokens[index++]);
  while (index < tokens.length) {
    if (/^[a-z]$/i.test(tokens[index])) command = tokens[index++].toUpperCase();
    if (command === 'M' || command === 'L') points.push([read(), read()]);
    else if (command === 'Q') {
      const [x0, y0] = points[points.length - 1];
      const cx = read(), cy = read(), x = read(), y = read();
      for (let step = 1; step <= curveSteps; step++) {
        const t = step / curveSteps, u = 1 - t;
        points.push([u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y]);
      }
    } else if (command === 'Z') { command = ''; }
    else throw new Error(`Unsupported path command near token ${index}`);
  }
  // A closed loop: drop a final point that repeats the first.
  const [fx, fy] = points[0], [lx, ly] = points[points.length - 1];
  if (Math.hypot(fx - lx, fy - ly) < 1e-6) points.pop();
  return points;
}

/** The closed loop resampled to `count` points evenly spaced along its length. */
export function resampleLoop(points: Vec2[], count: number) {
  const loop = [...points, points[0]];
  const cumulative = [0];
  for (let i = 1; i < loop.length; i++) cumulative.push(cumulative[i - 1] + Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]));
  const length = cumulative[cumulative.length - 1];
  const out: Vec2[] = [];
  let segment = 0;
  for (let k = 0; k < count; k++) {
    const s = (k / count) * length;
    while (cumulative[segment + 1] < s) segment++;
    const span = cumulative[segment + 1] - cumulative[segment] || 1;
    const t = (s - cumulative[segment]) / span;
    out.push([loop[segment][0] + (loop[segment + 1][0] - loop[segment][0]) * t, loop[segment][1] + (loop[segment + 1][1] - loop[segment][1]) * t]);
  }
  return { points: out, length };
}

export type Track = {
  points: Vec2[];
  tangents: Vec2[];
  /** Unit normals pointing away from the middle of the loop. */
  normals: Vec2[];
  length: number;
  /** Where the original path's centre landed: subtract it from path coordinates. */
  centre: Vec2;
};

/** Even samples of the circuit, centred on the origin, with tangents and outward normals. */
export function sampleTrack(d: string, count = 360): Track {
  const flat = flattenPath(d);
  const xs = flat.map(p => p[0]), ys = flat.map(p => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const { points, length } = resampleLoop(flat.map(([x, y]) => [x - cx, y - cy] as Vec2), count);
  const n = points.length;
  const tangents = points.map((_, i) => {
    const a = points[(i - 1 + n) % n], b = points[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
    return [dx / m, dy / m] as Vec2;
  });
  let normals = tangents.map(([tx, ty]) => [ty, -tx] as Vec2);
  // Whichever way the path runs, the rightmost point's normal must face right.
  const right = points.reduce((best, p, i) => (p[0] > points[best][0] ? i : best), 0);
  if (normals[right][0] < 0) normals = normals.map(([x, y]) => [-x, -y] as Vec2);
  return { points, tangents, normals, length, centre: [cx, cy] };
}

/** Position, tangent and normal at distance s along the loop (wrapping). */
export function frameAt(track: Track, s: number) {
  const n = track.points.length;
  const f = ((((s / track.length) % 1) + 1) % 1) * n;
  const i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f);
  const lerp = (a: Vec2, b: Vec2): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const unit = (v: Vec2): Vec2 => { const m = Math.hypot(v[0], v[1]) || 1; return [v[0] / m, v[1] / m]; };
  return { point: lerp(track.points[i], track.points[j]), tangent: unit(lerp(track.tangents[i], track.tangents[j])), normal: unit(lerp(track.normals[i], track.normals[j])) };
}

/**
 * Which side of each sample a kerb belongs on: +1 or -1 along the normal (the
 * outside of a corner), or 0 on a straight. Smoothed so kerbs come in runs.
 */
export function kerbSides(track: Track, threshold = 0.022, window = 3): number[] {
  const n = track.points.length;
  const step = track.length / n;
  const bend = track.tangents.map((_, i) => {
    const a = track.tangents[(i - 1 + n) % n], b = track.tangents[(i + 1) % n];
    // The change in direction points into the corner.
    const dx = (b[0] - a[0]) / (2 * step), dy = (b[1] - a[1]) / (2 * step);
    return { size: Math.hypot(dx, dy), inward: dx * track.normals[i][0] + dy * track.normals[i][1] };
  });
  return bend.map((_, i) => {
    let size = 0, inward = 0;
    for (let k = -window; k <= window; k++) { const b = bend[(i + k + n) % n]; size += b.size; inward += b.inward; }
    if (size / (2 * window + 1) < threshold) return 0;
    return inward > 0 ? -1 : 1;
  });
}

class MeshBuilder {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private i: number[] = [];
  vertex(x: number, y: number, z: number, normal: [number, number, number], color: Rgba) {
    this.p.push(x, y, z); this.n.push(...normal); this.c.push(...color);
    return this.p.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) { this.i.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  get size() { return this.p.length / 3; }
  build(): MeshData {
    if (this.size > 65535) throw new Error('Mesh too large for 16-bit indices');
    return { positions: new Float32Array(this.p), normals: new Float32Array(this.n), colors: new Float32Array(this.c), indices: new Uint16Array(this.i) };
  }
}

export function hex(value: string, alpha = 1): Rgba {
  const v = parseInt(value.replace('#', ''), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255, alpha];
}

const UP: [number, number, number] = [0, 1, 0];

export type CircuitOptions = {
  /** Half the track's width; the flat card strokes it 13 wide. */
  halfWidth?: number;
  /** How far the track stands off the slab. */
  height?: number;
  /** Distance along the lap of the start line. */
  flagAt?: number;
  /** Light direction, used only to place the soft shadow. */
  light?: [number, number, number];
};

/** Everything static: the raised track with kerbs, sector lines and flag; the glass slab; the track's shadow. */
export function buildCircuit(track: Track, options: CircuitOptions = {}) {
  const w = options.halfWidth ?? 6.5;
  const h = options.height ?? 5;
  const light = options.light ?? [-0.4, 0.85, 0.35];
  const n = track.points.length;
  const solid = new MeshBuilder();
  const at = (i: number) => track.points[(i + n) % n];
  const nor = (i: number) => track.normals[(i + n) % n];

  // Track top and its two side walls. Vertices are shared along the loop so
  // the curves shade smoothly.
  const top = hex('#fdfcff'), wall = hex('#ebe4f2');
  const strips: number[][] = [[], [], [], [], [], []];
  for (let i = 0; i < n; i++) {
    const [x, z] = at(i), [nx, nz] = nor(i);
    const ix = x - nx * w, iz = z - nz * w, ox = x + nx * w, oz = z + nz * w;
    strips[0].push(solid.vertex(ix, h, iz, UP, top));
    strips[1].push(solid.vertex(ox, h, oz, UP, top));
    strips[2].push(solid.vertex(ox, h, oz, [nx, 0, nz], wall));
    strips[3].push(solid.vertex(ox, 0, oz, [nx, 0, nz], wall));
    strips[4].push(solid.vertex(ix, h, iz, [-nx, 0, -nz], wall));
    strips[5].push(solid.vertex(ix, 0, iz, [-nx, 0, -nz], wall));
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    solid.quad(strips[0][i], strips[0][j], strips[1][j], strips[1][i]);
    solid.quad(strips[2][i], strips[2][j], strips[3][j], strips[3][i]);
    solid.quad(strips[5][i], strips[5][j], strips[4][j], strips[4][i]);
  }

  // Kerbs: red and white bands on the outside of the corners, a step lower
  // than the track.
  const sides = kerbSides(track);
  const kerbTop = h - 1.4, kerbWidth = 3.4, stripe = 5;
  const step = track.length / n;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const side = sides[i];
    if (!side || sides[j] !== side) continue;
    const color = Math.floor((i * step) / stripe) % 2 ? hex('#ff4b33') : hex('#ffffff');
    const edge = (k: number, offset: number, y: number, normal: [number, number, number]) => {
      const [x, z] = at(k), [nx, nz] = nor(k);
      return solid.vertex(x + nx * side * offset, y, z + nz * side * offset, normal, color);
    };
    const [nx, nz] = nor(i), out: [number, number, number] = [nx * side, 0, nz * side];
    const a = edge(i, w, kerbTop, UP), b = edge(j, w, kerbTop, UP), c = edge(j, w + kerbWidth, kerbTop, UP), d = edge(i, w + kerbWidth, kerbTop, UP);
    solid.quad(a, b, c, d);
    const e = edge(i, w + kerbWidth, kerbTop, out), f = edge(j, w + kerbWidth, kerbTop, out), g = edge(j, w + kerbWidth, 0, out), k = edge(i, w + kerbWidth, 0, out);
    solid.quad(e, f, g, k);
  }

  // Thin decals on the track top: a dark line at each sector boundary and the
  // chequered start line.
  const lift = h + 0.04;
  function band(s0: number, s1: number, across0: number, across1: number, color: Rgba) {
    const a = frameAt(track, s0), b = frameAt(track, s1);
    const v = (f: typeof a, across: number) => solid.vertex(f.point[0] + f.normal[0] * across, lift, f.point[1] + f.normal[1] * across, UP, color);
    solid.quad(v(a, across0), v(b, across0), v(b, across1), v(a, across1));
  }
  for (let sector = 0; sector < 4; sector++) {
    const s = (sector / 4) * track.length;
    band(s - 1.2, s + 1.2, -w, w, hex('#14151b'));
  }
  const flag = options.flagAt ?? 38;
  for (let col = 0; col < 2; col++) for (let row = 0; row < 4; row++) {
    const across = -w + (row * 2 * w) / 4;
    band(flag + col * 2.4, flag + (col + 1) * 2.4, across, across + (2 * w) / 4, (col + row) % 2 ? hex('#14151b') : hex('#ffffff'));
  }

  // The slab the circuit sits on: a rounded block of glass.
  const xs = track.points.map(p => p[0]), zs = track.points.map(p => p[1]);
  const margin = w + kerbWidth + 12;
  const hx = Math.max(...xs.map(Math.abs)) + margin, hz = Math.max(...zs.map(Math.abs)) + margin;
  const slab = new MeshBuilder();
  const radius = 24, depth = 8, arc = 10;
  const outline: { x: number; z: number; nx: number; nz: number }[] = [];
  const corners: [number, number, number][] = [[hx - radius, hz - radius, 0], [-(hx - radius), hz - radius, Math.PI / 2], [-(hx - radius), -(hz - radius), Math.PI], [hx - radius, -(hz - radius), Math.PI * 1.5]];
  for (const [cx, cz, start] of corners) for (let k = 0; k <= arc; k++) {
    const angle = start + (k / arc) * (Math.PI / 2);
    outline.push({ x: cx + Math.cos(angle) * radius, z: cz + Math.sin(angle) * radius, nx: Math.cos(angle), nz: Math.sin(angle) });
  }
  const glassTop = hex('#ffffff', 0.3), glassSide = hex('#ffffff', 0.55);
  const centre = slab.vertex(0, 0, 0, UP, glassTop);
  const rim = outline.map(o => slab.vertex(o.x, 0, o.z, UP, glassTop));
  for (let k = 0; k < rim.length; k++) slab.tri(centre, rim[(k + 1) % rim.length], rim[k]);
  const upper = outline.map(o => slab.vertex(o.x, 0, o.z, [o.nx, 0, o.nz], glassSide));
  const lower = outline.map(o => slab.vertex(o.x, -depth, o.z, [o.nx, 0, o.nz], hex('#ffffff', 0.35)));
  for (let k = 0; k < outline.length; k++) { const m = (k + 1) % outline.length; slab.quad(upper[k], upper[m], lower[m], lower[k]); }

  // A soft shadow under the track, cast away from the light.
  const shadow = new MeshBuilder();
  const sx = (-light[0] / light[1]) * h, sz = (-light[2] / light[1]) * h;
  const dark = hex('#3b1640', 0.2), clear = hex('#3b1640', 0);
  const rows: number[][] = [[], [], [], []];
  const offsets: [number, Rgba][] = [[-(w + 7), clear], [-(w + 1), dark], [w + 1, dark], [w + 7, clear]];
  for (let i = 0; i < n; i++) {
    const [x, z] = at(i), [nx, nz] = nor(i);
    offsets.forEach(([offset, color], r) => rows[r].push(shadow.vertex(x + nx * offset + sx, 0.04, z + nz * offset + sz, UP, color)));
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    for (let r = 0; r < 3; r++) shadow.quad(rows[r][i], rows[r][j], rows[r + 1][j], rows[r + 1][i]);
  }

  return { solid: solid.build(), slab: slab.build(), shadow: shadow.build(), halfWidth: w, height: h, extent: Math.hypot(hx, hz) };
}

/** The car: a small block, nose along +x, sitting on y = 0. */
export function buildCar(scale = 1.5): MeshData {
  const car = new MeshBuilder();
  const body = hex('#ff3a22');
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: Rgba) => {
    const faces: [[number, number, number], [number, number, number][]][] = [
      [[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]],
      [[-1, 0, 0], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]]],
      [[0, 1, 0], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]],
      [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]],
      [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]],
    ];
    for (const [normal, corners] of faces) {
      const [a, b, c, d] = corners.map(([x, y, z]) => car.vertex(x * scale, y * scale, z * scale, normal, color));
      car.quad(a, b, c, d);
    }
  };
  box(-4, 4, 0.3, 1.7, -2, 2, body);
  box(-1.2, 1.6, 1.7, 2.6, -1.1, 1.1, hex('#1b1c24'));
  box(-4.6, -3.2, 1.7, 2.4, -2.3, 2.3, body);
  return car.build();
}

/** A flat disc that fades from the middle out, for the glow under the car. */
export function buildGlow(radius = 10, color = '#ff3a22', strength = 0.5): MeshData {
  const glow = new MeshBuilder();
  const centre = glow.vertex(0, 0, 0, UP, hex(color, strength));
  const ring = Array.from({ length: 24 }, (_, k) => {
    const angle = (k / 24) * Math.PI * 2;
    return glow.vertex(Math.cos(angle) * radius, 0, Math.sin(angle) * radius, UP, hex(color, 0));
  });
  for (let k = 0; k < ring.length; k++) glow.tri(centre, ring[(k + 1) % ring.length], ring[k]);
  return glow.build();
}

/** The trail behind the car: a thin ribbon that fades in toward the car. */
export function buildTrail(track: Track, carAt: number, span: number, lift: number, steps = 32) {
  const positions: number[] = [], colors: number[] = [], normals: number[] = [];
  const [r, g, b] = hex('#ff6248');
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const f = frameAt(track, carAt - span * (1 - t));
    const alpha = t * 0.85;
    for (const across of [-1.8, 1.8]) {
      positions.push(f.point[0] + f.normal[0] * across, lift, f.point[1] + f.normal[1] * across);
      normals.push(0, 1, 0);
      colors.push(r, g, b, alpha);
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), colors: new Float32Array(colors), count: (steps + 1) * 2 };
}
