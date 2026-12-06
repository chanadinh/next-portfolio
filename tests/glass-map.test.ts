import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeLensField } from '../lib/glass-map';

const spec = { width: 120, height: 60, radius: 20, bevel: 12 };
function pixel(field: ReturnType<typeof computeLensField>, x: number, y: number) {
  const i = (y * field.width + x) * 4;
  return { r: field.data[i], g: field.data[i + 1], b: field.data[i + 2], a: field.data[i + 3] };
}

test('the map is lens-sized, opaque, and neutral in the flat middle', () => {
  const field = computeLensField(spec);
  assert.equal(field.width, 120); assert.equal(field.height, 60);
  assert.equal(field.data.length, 120 * 60 * 4);
  for (let i = 3; i < field.data.length; i += 4) assert.equal(field.data[i], 255);
  assert.deepEqual(pixel(field, 60, 30), { r: 128, g: 128, b: 128, a: 255 });
  // Just inside the bevel is still flat.
  assert.deepEqual(pixel(field, 60, 13), { r: 128, g: 128, b: 128, a: 255 });
});

test('the rim pulls content inward, strongest at the edge', () => {
  const field = computeLensField(spec);
  const left = pixel(field, 0, 30), nearLeft = pixel(field, 6, 30), right = pixel(field, 119, 30);
  assert.ok(left.r > nearLeft.r && nearLeft.r > 128, 'left rim reads from the right');
  assert.equal(left.g, 128);
  assert.equal(left.r + right.r, 256, 'right rim mirrors the left');
  const top = pixel(field, 60, 0), bottom = pixel(field, 60, 59);
  assert.ok(top.g > 128, 'top rim reads from below');
  assert.equal(top.g + bottom.g, 256, 'bottom rim mirrors the top');
});

test('rounded corners bend diagonally and leave the cut-off corner alone', () => {
  const field = computeLensField(spec);
  assert.deepEqual(pixel(field, 0, 0), { r: 128, g: 128, b: 128, a: 255 });
  const corner = pixel(field, 7, 7);
  assert.ok(corner.r > 128 && corner.g > 128);
  const opposite = pixel(field, 112, 52);
  assert.equal(corner.r + opposite.r, 256);
  assert.equal(corner.g + opposite.g, 256);
});

test('odd sizes and oversized radii stay within the lens', () => {
  const field = computeLensField({ width: 21.4, height: 15.6, radius: 99, bevel: 6 });
  assert.equal(field.width, 21); assert.equal(field.height, 16);
  const centre = pixel(field, 10, 8);
  assert.deepEqual([centre.r, centre.g], [128, 128]);
});
