// Displacement maps for refracting glass, after Aave's "Building Glass for the Web".
// A map is an image the size of the lens: red says how far each pixel bends
// horizontally, green vertically, and 128 means "leave it alone". It feeds an
// SVG feDisplacementMap that bends the lens's own content, which works in every
// modern browser (unlike an SVG filter inside backdrop-filter).

export type LensSpec = {
  width: number;
  height: number;
  radius: number;
  /** Width of the curved rim, in px. Everything further in stays flat. */
  bevel: number;
};

const NEUTRAL = 128;

/**
 * RGBA pixels for a rounded-rectangle lens. Each channel stores a unit
 * displacement d in [-1, 1] as 128 + 127 * d, so "no shift" is exactly 128 in
 * every quadrant and mirrors exactly (v becomes 256 - v); pair it with an
 * feDisplacementMap scale of 2 * (largest shift in px).
 *
 * Near the rim the glass curves away, so pixels there read content from further
 * in, along the rim's normal, the way light bends through a thick edge. The
 * shape has four-fold symmetry, so only the top-left quadrant is computed and
 * mirrored, negating x across the vertical axis and y across the horizontal.
 */
export function computeLensField({ width, height, radius, bevel }: LensSpec) {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  const rim = Math.max(1, bevel);
  const data = new Uint8ClampedArray(w * h * 4);
  const halfW = w / 2, halfH = h / 2;

  function write(x: number, y: number, red: number, green: number) {
    const i = (y * w + x) * 4;
    data[i] = red; data[i + 1] = green; data[i + 2] = NEUTRAL; data[i + 3] = 255;
  }

  for (let y = 0; y < Math.ceil(h / 2); y++) {
    for (let x = 0; x < Math.ceil(w / 2); x++) {
      // Distance from the centre, folded into one quadrant.
      const px = halfW - (x + 0.5);
      const py = halfH - (y + 0.5);
      const qx = px - (halfW - r);
      const qy = py - (halfH - r);
      const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      let dx = 0, dy = 0;
      if (outside < 0 && -outside < rim) {
        // The rim's outward normal, here pointing up and to the left.
        let nx: number, ny: number;
        if (qx > 0 && qy > 0) { const length = Math.hypot(qx, qy); nx = qx / length; ny = qy / length; }
        else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
        // A circular profile: flat inside, steepest right at the edge.
        const t = 1 - -outside / rim;
        const strength = 1 - Math.sqrt(1 - t * t);
        // Pull inward: in this quadrant, inward is toward +x and +y.
        dx = nx * strength;
        dy = ny * strength;
      }
      const red = NEUTRAL + Math.round(127 * dx);
      const green = NEUTRAL + Math.round(127 * dy);
      const mirrorX = w - 1 - x, mirrorY = h - 1 - y;
      write(x, y, red, green);
      write(mirrorX, y, 256 - red, green);
      write(x, mirrorY, red, 256 - green);
      write(mirrorX, mirrorY, 256 - red, 256 - green);
    }
  }
  return { data, width: w, height: h };
}

/** The map as a PNG data URL, for an feImage. Browser only. */
export function lensMapUrl(spec: LensSpec) {
  const field = computeLensField(spec);
  const canvas = document.createElement('canvas');
  canvas.width = field.width;
  canvas.height = field.height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.putImageData(new ImageData(field.data, field.width, field.height), 0, 0);
  return canvas.toDataURL('image/png');
}
