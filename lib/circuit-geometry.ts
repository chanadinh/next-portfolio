// Geometry for the 3D hero network, built from the same node list as the flat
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

/** Even samples of a closed path, centred on the origin, with tangents and outward normals. */
export function sampleTrack(d: string, count = 360, centre?: Vec2): Track {
  const flat = flattenPath(d);
  const xs = flat.map(p => p[0]), ys = flat.map(p => p[1]);
  const [cx, cy] = centre ?? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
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

/** A box with flat-shaded faces (no bottom), from (x0, y0, z0) to (x1, y1, z1). */
function box(mesh: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, side: Rgba, top: Rgba = side) {
  const faces: [[number, number, number], [number, number, number][], Rgba][] = [
    [[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], side],
    [[-1, 0, 0], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]], side],
    [[0, 1, 0], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], top],
    [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], side],
    [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], side],
  ];
  for (const [normal, corners, color] of faces) {
    const [a, b, c, d] = corners.map(([x, y, z]) => mesh.vertex(x, y, z, normal, color));
    mesh.quad(a, b, c, d);
  }
}

/** A raised bar between two points on the slab, with a lit top and side walls. */
function link(mesh: MeshBuilder, from: Vec2, to: Vec2, halfWidth: number, height: number, side: Rgba, top: Rgba) {
  const dx = to[0] - from[0], dz = to[1] - from[1], m = Math.hypot(dx, dz) || 1;
  const nx = -dz / m * halfWidth, nz = dx / m * halfWidth;
  const corner = (p: Vec2, sign: number, y: number, normal: [number, number, number], color: Rgba) => mesh.vertex(p[0] + nx * sign, y, p[1] + nz * sign, normal, color);
  mesh.quad(corner(from, -1, height, UP, top), corner(to, -1, height, UP, top), corner(to, 1, height, UP, top), corner(from, 1, height, UP, top));
  const out: [number, number, number] = [nx / halfWidth, 0, nz / halfWidth];
  const back: [number, number, number] = [-out[0], 0, -out[2]];
  mesh.quad(corner(from, 1, height, out, side), corner(to, 1, height, out, side), corner(to, 1, 0, out, side), corner(from, 1, 0, out, side));
  mesh.quad(corner(from, -1, 0, back, side), corner(to, -1, 0, back, side), corner(to, -1, height, back, side), corner(from, -1, height, back, side));
}

export type NetworkNode = { id: string; x: number; y: number; size?: number; height?: number };
export type Network = {
  nodes: NetworkNode[];
  /** Node ids the packet loops through, in order. */
  route: string[];
  /** Extra links that carry no packet: [from, to] ids. */
  links: [string, string][];
};

/** The packet's loop as an SVG path, in the network's own coordinates. */
export function routePath(network: Network) {
  const at = new Map(network.nodes.map(node => [node.id, node]));
  return network.route.map((id, index) => `${index ? 'L' : 'M'}${at.get(id)!.x} ${at.get(id)!.y}`).join(' ') + ' Z';
}

/** The centre of the nodes' bounds: the model is built around it. */
export function networkCentre(network: Network): Vec2 {
  const xs = network.nodes.map(node => node.x), ys = network.nodes.map(node => node.y);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

export const LINK_HEIGHT = 1.2;

/**
 * Everything static: links and server nodes (opaque), the dark glass slab,
 * and a faint grid and soft shadows drawn over the slab.
 */
export function buildNetwork(network: Network) {
  const [cx, cy] = networkCentre(network);
  const at = new Map(network.nodes.map(node => [node.id, [node.x - cx, node.y - cy] as Vec2]));
  const solid = new MeshBuilder();
  const overlay = new MeshBuilder();

  // Links: the packet's loop a little brighter than the rest of the mesh.
  const pairs: [string, string, boolean][] = [
    ...network.route.map((id, index) => [id, network.route[(index + 1) % network.route.length], true] as [string, string, boolean]),
    ...network.links.map(([a, b]) => [a, b, false] as [string, string, boolean]),
  ];
  for (const [a, b, onRoute] of pairs) {
    link(solid, at.get(a)!, at.get(b)!, onRoute ? 1.3 : 0.8, onRoute ? LINK_HEIGHT : LINK_HEIGHT * 0.6, hex(onRoute ? '#1b6b3f' : '#16402b'), hex(onRoute ? '#2fd673' : '#1f7a48'));
  }

  // Nodes: dark server blocks with a lit status panel on top.
  for (const node of network.nodes) {
    const [x, z] = at.get(node.id)!;
    const half = (node.size ?? 14) / 2, height = node.height ?? 12;
    box(solid, x - half, x + half, 0, height, z - half, z + half, hex('#0f1d17'), hex('#14271f'));
    const inset = half * 0.55;
    const lift = height + 0.05;
    const v = (px: number, pz: number) => solid.vertex(px, lift, pz, UP, hex('#39ff88'));
    solid.quad(v(x - inset, z - inset), v(x - inset, z + inset), v(x + inset, z + inset), v(x + inset, z - inset));
    // A soft shadow under each node, cast down and back.
    const shadow = (px: number, pz: number, alpha: number) => overlay.vertex(px, 0.04, pz, UP, hex('#000000', alpha));
    const reach = half + 6;
    const centre = shadow(x + 2, z - 2, 0.45);
    const ring = Array.from({ length: 16 }, (_, k) => {
      const angle = (k / 16) * Math.PI * 2;
      return shadow(x + 2 + Math.cos(angle) * reach, z - 2 + Math.sin(angle) * reach, 0);
    });
    for (let k = 0; k < ring.length; k++) overlay.tri(centre, ring[(k + 1) % ring.length], ring[k]);
  }

  // The slab: a rounded block of dark glass.
  const xs = [...at.values()].map(p => p[0]), zs = [...at.values()].map(p => p[1]);
  const margin = 22;
  const hx = Math.max(...xs.map(Math.abs)) + margin, hz = Math.max(...zs.map(Math.abs)) + margin;
  const slab = new MeshBuilder();
  const radius = 10, depth = 8, arc = 6;
  const outline: { x: number; z: number; nx: number; nz: number }[] = [];
  const corners: [number, number, number][] = [[hx - radius, hz - radius, 0], [-(hx - radius), hz - radius, Math.PI / 2], [-(hx - radius), -(hz - radius), Math.PI], [hx - radius, -(hz - radius), Math.PI * 1.5]];
  for (const [ox, oz, start] of corners) for (let k = 0; k <= arc; k++) {
    const angle = start + (k / arc) * (Math.PI / 2);
    outline.push({ x: ox + Math.cos(angle) * radius, z: oz + Math.sin(angle) * radius, nx: Math.cos(angle), nz: Math.sin(angle) });
  }
  const glassTop = hex('#0a1410', 0.82), glassSide = hex('#39ff88', 0.18);
  const middle = slab.vertex(0, 0, 0, UP, glassTop);
  const rim = outline.map(o => slab.vertex(o.x, 0, o.z, UP, glassTop));
  for (let k = 0; k < rim.length; k++) slab.tri(middle, rim[(k + 1) % rim.length], rim[k]);
  const upper = outline.map(o => slab.vertex(o.x, 0, o.z, [o.nx, 0, o.nz], glassSide));
  const lower = outline.map(o => slab.vertex(o.x, -depth, o.z, [o.nx, 0, o.nz], hex('#39ff88', 0.06)));
  for (let k = 0; k < outline.length; k++) { const m = (k + 1) % outline.length; slab.quad(upper[k], upper[m], lower[m], lower[k]); }

  // A faint grid etched into the slab.
  const step = 16, line = 0.35, gridColor = hex('#39ff88', 0.09);
  const gridLine = (x0: number, z0: number, x1: number, z1: number) => {
    const v = (x: number, z: number) => overlay.vertex(x, 0.03, z, UP, gridColor);
    overlay.quad(v(x0, z0), v(x0, z1), v(x1, z1), v(x1, z0));
  };
  for (let x = -Math.floor((hx - 4) / step) * step; x <= hx - 4; x += step) gridLine(x - line, -(hz - 4), x + line, hz - 4);
  for (let z = -Math.floor((hz - 4) / step) * step; z <= hz - 4; z += step) gridLine(-(hx - 4), z - line, hx - 4, z + line);

  return { solid: solid.build(), slab: slab.build(), overlay: overlay.build(), extent: Math.hypot(hx, hz), centre: [cx, cy] as Vec2 };
}

/** The packet: a small glowing cube, sitting on y = 0. */
export function buildPacket(size = 4.2, color = '#39ff88', top = '#b8ffd4'): MeshData {
  const packet = new MeshBuilder();
  const h = size / 2;
  box(packet, -h, h, 0, size, -h, h, hex(color), hex(top));
  return packet.build();
}

/** A flat disc that fades from the middle out, for the glow under the packet. */
export function buildGlow(radius = 10, color = '#39ff88', strength = 0.5): MeshData {
  const glow = new MeshBuilder();
  const centre = glow.vertex(0, 0, 0, UP, hex(color, strength));
  const ring = Array.from({ length: 24 }, (_, k) => {
    const angle = (k / 24) * Math.PI * 2;
    return glow.vertex(Math.cos(angle) * radius, 0, Math.sin(angle) * radius, UP, hex(color, 0));
  });
  for (let k = 0; k < ring.length; k++) glow.tri(centre, ring[(k + 1) % ring.length], ring[k]);
  return glow.build();
}

/** A column of light standing on a node when a probe lands: bright at the foot, gone at the top. */
export function buildBeam(radius = 2.4, height = 34, color = '#39ff88', strength = 0.7): MeshData {
  const beam = new MeshBuilder();
  const sides = 12;
  for (let k = 0; k < sides; k++) {
    const a0 = (k / sides) * Math.PI * 2, a1 = ((k + 1) / sides) * Math.PI * 2;
    const n: [number, number, number] = [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)];
    const foot = (a: number) => beam.vertex(Math.cos(a) * radius, 0, Math.sin(a) * radius, n, hex(color, strength));
    const tip = (a: number) => beam.vertex(Math.cos(a) * radius * 0.6, height, Math.sin(a) * radius * 0.6, n, hex(color, 0));
    beam.quad(foot(a0), tip(a0), tip(a1), foot(a1));
  }
  return beam.build();
}

/** The trail behind the packet: a thin ribbon that fades in toward it. */
export function buildTrail(track: Track, at: number, span: number, lift: number, steps = 32, color = '#39ff88', halfWidth = 1.6) {
  const positions: number[] = [], colors: number[] = [], normals: number[] = [];
  const [r, g, b] = hex(color);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const f = frameAt(track, at - span * (1 - t));
    const alpha = t * 0.85;
    for (const across of [-halfWidth, halfWidth]) {
      positions.push(f.point[0] + f.normal[0] * across, lift, f.point[1] + f.normal[1] * across);
      normals.push(0, 1, 0);
      colors.push(r, g, b, alpha);
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), colors: new Float32Array(colors), count: (steps + 1) * 2 };
}
