import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCar, buildCircuit, buildTrail, flattenPath, frameAt, kerbSides, resampleLoop, sampleTrack } from '../lib/circuit-geometry';

const circuit = 'M50 236 L176 236 Q208 236 206 204 L200 140 Q198 118 214 104 Q228 90 214 72 Q198 54 172 64 L104 92 Q84 100 78 80 Q72 58 50 62 Q30 66 32 92 L36 150 Q38 172 58 178 Q74 184 64 200 L44 224 Q38 236 50 236 Z';

test('the path flattens into a closed loop that starts at its first point', () => {
  const points = flattenPath(circuit);
  assert.deepEqual(points[0], [50, 236]);
  assert.ok(points.length > 100);
  const last = points[points.length - 1];
  assert.ok(Math.hypot(last[0] - 50, last[1] - 236) > 1e-6, 'the closing point is not repeated');
  assert.throws(() => flattenPath('M0 0 C1 1 2 2 3 3'));
});

test('resampling spaces points evenly and keeps the length', () => {
  const square = resampleLoop([[0, 0], [10, 0], [10, 10], [0, 10]], 8);
  assert.equal(square.length, 40);
  assert.deepEqual(square.points[2], [10, 0]);
  assert.deepEqual(square.points[5], [5, 10]);
});

test('the track is centred, its normals face outward and the shared frame wraps', () => {
  const track = sampleTrack(circuit, 360);
  assert.equal(track.points.length, 360);
  // The centre of the drawn curve's bounds (control points don't count).
  assert.ok(Math.abs(track.centre[0] - 126.4) < 0.1 && Math.abs(track.centre[1] - 148.2) < 0.1);
  const xs = track.points.map(p => p[0]);
  assert.ok(Math.abs(Math.max(...xs) + Math.min(...xs)) < 1);
  // The bottom straight runs along y = 236, so its normal points down the card.
  const start = frameAt(track, 20);
  assert.ok(Math.abs(start.point[1] - (236 - track.centre[1])) < 1e-6);
  assert.ok(start.normal[1] > 0.99);
  assert.ok(start.tangent[0] > 0.99);
  for (const [x, y] of track.normals) assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-9);
  const wrapped = frameAt(track, track.length + 20);
  assert.ok(Math.abs(wrapped.point[0] - start.point[0]) < 1e-9);
});

test('kerbs sit only in corners, on the outside', () => {
  const track = sampleTrack(circuit, 360);
  const sides = kerbSides(track);
  // Mid-way along the bottom straight: no kerb.
  assert.equal(sides[Math.round((60 / track.length) * 360)], 0);
  // The first corner turns left (up the card), so the outside is the normal's side.
  const corner = Math.round((150 / track.length) * 360);
  assert.ok(sides.slice(corner - 4, corner + 4).some(side => side === 1));
  assert.ok(sides.some(side => side === -1), 'the S-bends put some kerbs on the other side');
});

test('the meshes are well formed for 16-bit WebGL buffers', () => {
  const track = sampleTrack(circuit);
  const built = buildCircuit(track);
  for (const mesh of [built.solid, built.slab, built.shadow, buildCar()]) {
    const vertices = mesh.positions.length / 3;
    assert.equal(mesh.normals.length, vertices * 3);
    assert.equal(mesh.colors.length, vertices * 4);
    assert.equal(mesh.indices.length % 3, 0);
    assert.ok(Math.max(...mesh.indices) < vertices);
    assert.ok(mesh.positions.every(Number.isFinite));
  }
  // The slab reaches past every point of the track.
  const slabX = Math.max(...Array.from(built.slab.positions).filter((_, i) => i % 3 === 0));
  assert.ok(slabX > Math.max(...track.points.map(p => p[0])) + built.halfWidth);
  const trail = buildTrail(track, 0, 50, 5, 10);
  assert.equal(trail.count, 22);
  assert.equal(trail.colors[3], 0);
  assert.ok(Math.abs(trail.colors[trail.colors.length - 1] - 0.85) < 1e-6);
});
