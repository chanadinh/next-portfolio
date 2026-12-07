// The hero network in 3D: plain WebGL, no library, loaded after the page is
// idle. It follows the page's motion switch (and so reduced motion), draws only
// while on screen, and hands back to the flat SVG card if WebGL is missing or
// the context is lost.

import { LINK_HEIGHT, buildBeam, buildGlow, buildNetwork, buildPacket, buildTrail, frameAt, networkCentre, routePath, sampleTrack, type MeshData, type Network } from './circuit-geometry';

const LAP_SECONDS = 7;
const TRAIL = 0.14;
const ELEVATION = (52 * Math.PI) / 180;
const FOV = (28 * Math.PI) / 180;
const LIGHT: [number, number, number] = normalize([-0.4, 0.85, 0.35]);

const VERTEX = `
attribute vec3 aPosition; attribute vec3 aNormal; attribute vec4 aColor;
uniform mat4 uViewProjection; uniform mat4 uModel;
varying vec3 vNormal; varying vec3 vWorld; varying vec4 vColor;
void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorld = world.xyz;
  vNormal = (uModel * vec4(aNormal, 0.0)).xyz;
  vColor = aColor;
  gl_Position = uViewProjection * world;
}`;

// Soft diffuse light, a little specular, and a green fresnel rim that makes
// the glass slab glow at grazing angles. Output is premultiplied.
const FRAGMENT = `
precision mediump float;
uniform vec3 uLight; uniform vec3 uEye; uniform float uFresnel; uniform float uGlow; uniform vec3 uRim; uniform float uAlpha;
varying vec3 vNormal; varying vec3 vWorld; varying vec4 vColor;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vWorld);
  float diffuse = max(dot(n, uLight), 0.0);
  float spec = pow(max(dot(n, normalize(uLight + v)), 0.0), 40.0) * 0.25;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 lit = vColor.rgb * (0.58 + 0.48 * diffuse) + spec;
  vec3 color = mix(lit, vColor.rgb * 1.08, uGlow) + rim * uFresnel * 0.6 * uRim;
  float alpha = vColor.a + (1.0 - vColor.a) * rim * uFresnel * 0.5;
  gl_FragColor = vec4(min(color, 1.0) * alpha, alpha) * uAlpha;
}`;

type Mat4 = Float32Array;

function normalize(v: [number, number, number]): [number, number, number] {
  const m = Math.hypot(...v) || 1;
  return [v[0] / m, v[1] / m, v[2] / m];
}

function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];
    out[c * 4 + r] = sum;
  }
  return out;
}

function perspective(fovy: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovy / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}

function lookAt(eye: [number, number, number], target: [number, number, number]): Mat4 {
  const z = normalize([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const x = normalize([z[2], 0, -z[0]]);
  const y: [number, number, number] = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

const rotateY = (a: number): Mat4 => new Float32Array([Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1]);
const rotateX = (a: number): Mat4 => new Float32Array([1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1]);
const translate = (x: number, y: number, z: number): Mat4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const scale = (k: number): Mat4 => new Float32Array([k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1]);

export type PingTone = 'ok' | 'err';
export type CircuitScene = { dispose: () => void; ping: (targets: string[], tone?: PingTone) => void };

// A command in the shell sends a probe from the hub to the nodes it touches.
const PING_FROM = 'hub';
const FLASH_SECONDS = 1.1;
const STILL_SECONDS = 1.1;
const GHOSTS = 7;

export type CircuitSceneOptions = {
  canvas: HTMLCanvasElement;
  /** The network the flat card draws. */
  network: Network;
  /** HTML labels kept upright over the model, at these network coordinates. */
  labels?: { element: HTMLElement; x: number; y: number }[];
  /** The element whose data-motion says whether animation may run. */
  motionRoot?: HTMLElement | null;
  /** Where pointer movement tilts the model. */
  stage?: HTMLElement | null;
  onReady?: () => void;
  onLap?: (lap: number) => void;
  onLost?: () => void;
};

/** Starts the scene, or returns null when WebGL is unavailable. */
export function mountCircuitScene(options: CircuitSceneOptions): CircuitScene | null {
  const { canvas, motionRoot, stage } = options;
  const context = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!context) return null;
  const gl: WebGLRenderingContext = context;

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const attribute = { position: gl.getAttribLocation(program, 'aPosition'), normal: gl.getAttribLocation(program, 'aNormal'), color: gl.getAttribLocation(program, 'aColor') };
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = { viewProjection: uniform('uViewProjection'), model: uniform('uModel'), light: uniform('uLight'), eye: uniform('uEye'), fresnel: uniform('uFresnel'), glow: uniform('uGlow'), rim: uniform('uRim'), alpha: uniform('uAlpha') };

  type Gpu = { position: WebGLBuffer; normal: WebGLBuffer; color: WebGLBuffer; index: WebGLBuffer | null; count: number };
  const buffers: WebGLBuffer[] = [];
  function buffer(data: Float32Array | Uint16Array, target: number = gl.ARRAY_BUFFER, usage: number = gl.STATIC_DRAW) {
    const b = gl.createBuffer()!;
    buffers.push(b);
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, usage);
    return b;
  }
  function upload(mesh: MeshData): Gpu {
    return { position: buffer(mesh.positions), normal: buffer(mesh.normals), color: buffer(mesh.colors), index: buffer(mesh.indices, gl.ELEMENT_ARRAY_BUFFER), count: mesh.indices.length };
  }
  function bind(mesh: Gpu) {
    for (const [location, b, size] of [[attribute.position, mesh.position, 3], [attribute.normal, mesh.normal, 3], [attribute.color, mesh.color, 4]] as const) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    }
  }

  // The packet's loop, in the same centred coordinates as the model.
  const scene = buildNetwork(options.network);
  const track = sampleTrack(routePath(options.network), 360, networkCentre(options.network));
  const solid = upload(scene.solid), slab = upload(scene.slab), overlay = upload(scene.overlay);
  const packet = upload(buildPacket()), glow = upload(buildGlow());
  const lift = LINK_HEIGHT + 0.08;
  const firstTrail = buildTrail(track, 0, TRAIL * track.length, lift);
  const trail: Gpu = { position: buffer(firstTrail.positions, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), normal: buffer(firstTrail.normals), color: buffer(firstTrail.colors, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), index: null, count: firstTrail.count };

  // The flat card's labels are in network coordinates; the model is centred.
  const [offsetX, offsetY] = scene.centre;
  const nodeAt = new Map(options.network.nodes.map(node => [node.id, { x: node.x - offsetX, z: node.y - offsetY, top: node.height ?? 12 }]));
  const probe = { ok: upload(buildPacket(5, '#39ff88', '#e6fff0')), err: upload(buildPacket(5, '#ff5f56', '#ffd6d2')) };
  const flash = { ok: upload(buildGlow(16, '#39ff88', 0.95)), err: upload(buildGlow(16, '#ff5f56', 1)) };
  const beam = { ok: upload(buildBeam(2.6, 36, '#5cff9d', 0.75)), err: upload(buildBeam(2.6, 36, '#ff5f56', 0.8)) };
  const halo = { ok: upload(buildGlow(7, '#b8ffd4', 0.9)), err: upload(buildGlow(7, '#ffc9c4', 0.9)) };
  type Ping = { from: { x: number; z: number; top: number }; to: { x: number; z: number; top: number }; tone: PingTone; start: number; flight: number; arc: number; still: boolean };
  let pings: Ping[] = [];
  let clock = 0;

  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  gl.uniform3fv(u.light, LIGHT);
  gl.uniform3fv(u.rim, [0.45, 1, 0.68]);

  let width = 0, height = 0;
  let viewProjection: Mat4 = new Float32Array(16);
  let eye: [number, number, number] = [0, 0, 0];
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width; height = rect.height;
    if (!width || !height) return;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const aspect = width / height;
    // Far enough back that the slab's corners stay inside the card at any turn.
    const half = Math.atan(Math.tan(FOV / 2) * Math.min(aspect, 1));
    const distance = (scene.extent * 0.94) / Math.sin(half);
    eye = [0, Math.sin(ELEVATION) * distance, Math.cos(ELEVATION) * distance];
    viewProjection = multiply(perspective(FOV, aspect, distance * 0.5, distance * 1.6), lookAt(eye, [0, -4, 0]));
    gl.uniformMatrix4fv(u.viewProjection, false, viewProjection);
    gl.uniform3fv(u.eye, eye);
  }

  let progress = 0.4; // where the flat card parks the packet
  let lap = 1;
  let sway = 0;
  let spin = 0, velocity = 0;
  const tilt = { x: 0, y: 0 }, target = { x: 0, y: 0 };
  let dragging: { id: number; x: number } | null = null;
  let visible = true, frame = 0, last = 0, ready = false;
  const running = () => motionRoot?.dataset.motion === 'running';

  function drawMesh(mesh: Gpu, model: Mat4, fresnel: number, glowAmount = 0, alpha = 1) {
    bind(mesh);
    gl.uniformMatrix4fv(u.model, false, model);
    gl.uniform1f(u.fresnel, fresnel);
    gl.uniform1f(u.glow, glowAmount);
    gl.uniform1f(u.alpha, alpha);
    if (mesh.index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0); }
    else gl.drawArrays(gl.TRIANGLE_STRIP, 0, mesh.count);
  }

  function draw() {
    if (!width) return;
    const model = multiply(rotateX(tilt.y * 0.12), rotateY(spin + Math.sin(sway * 0.4) * 0.22 + tilt.x * 0.3));
    const s = progress * track.length;
    const at = frameAt(track, s);
    const heading = Math.atan2(-at.tangent[1], at.tangent[0]);
    const place = multiply(model, translate(at.point[0], LINK_HEIGHT + 0.6, at.point[1]));

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.depthMask(true);
    drawMesh(solid, model, 0.12);
    drawMesh(packet, multiply(place, rotateY(heading)), 0.2, 0.7);
    gl.depthMask(false);
    drawMesh(slab, model, 0.9);
    drawMesh(overlay, model, 0);
    const next = buildTrail(track, s, TRAIL * track.length, lift);
    gl.bindBuffer(gl.ARRAY_BUFFER, trail.position); gl.bufferSubData(gl.ARRAY_BUFFER, 0, next.positions);
    gl.bindBuffer(gl.ARRAY_BUFFER, trail.color); gl.bufferSubData(gl.ARRAY_BUFFER, 0, next.colors);
    drawMesh(trail, model, 0, 1);
    drawMesh(glow, multiply(model, translate(at.point[0], lift + 0.02, at.point[1])), 0, 1);
    drawPings(model);

    const projection = multiply(viewProjection, model);
    for (const label of options.labels ?? []) {
      const x = label.x - offsetX, z = label.y - offsetY, y = 0.5;
      const cx = projection[0] * x + projection[4] * y + projection[8] * z + projection[12];
      const cy = projection[1] * x + projection[5] * y + projection[9] * z + projection[13];
      const cw = projection[3] * x + projection[7] * y + projection[11] * z + projection[15];
      label.element.style.transform = `translate(${((cx / cw) * 0.5 + 0.5) * width}px, ${(0.5 - (cy / cw) * 0.5) * height}px) translate(-50%, -50%)`;
    }
    if (!ready) { ready = true; options.onReady?.(); }
  }

  // Where a probe is at a point of its flight: a straight line on the slab, lifted into an arc.
  function along(p: Ping, t: number): [number, number, number] {
    const k = Math.max(0, Math.min(1, t));
    return [p.from.x + (p.to.x - p.from.x) * k, p.from.top + (p.to.top - p.from.top) * k + 3 + Math.sin(Math.PI * k) * p.arc, p.from.z + (p.to.z - p.from.z) * k];
  }
  function drawPings(model: Mat4) {
    for (const p of pings) {
      const t = clock - p.start;
      if (t < 0) continue;
      if (t < p.flight) {
        const k = t / p.flight;
        for (let g = GHOSTS - 1; g >= 0; g--) {
          const at = k - g * 0.045;
          if (at < 0) continue;
          const [x, y, z] = along(p, at);
          drawMesh(probe[p.tone], multiply(model, multiply(translate(x, y, z), scale(1 - g * 0.1))), 0.2, 0.8, g === 0 ? 1 : (1 - g / GHOSTS) * 0.6);
        }
        const [hx, hy, hz] = along(p, k);
        drawMesh(halo[p.tone], multiply(model, translate(hx, hy + 2.5, hz)), 0, 1, 0.9);
        continue;
      }
      const f = (t - p.flight) / (p.still ? STILL_SECONDS : FLASH_SECONDS);
      if (f > 1) continue;
      const fade = p.still ? 1 : 1 - f;
      const grow = p.still ? 0.9 : 0.4 + 1.3 * f;
      drawMesh(beam[p.tone], multiply(model, translate(p.to.x, p.to.top + 0.1, p.to.z)), 0, 1, p.still ? 0.8 : Math.min(1, (1 - f) * 1.6));
      drawMesh(flash[p.tone], multiply(model, multiply(translate(p.to.x, p.to.top + 0.15, p.to.z), scale(grow))), 0, 1, fade);
      drawMesh(flash[p.tone], multiply(model, multiply(translate(p.to.x, 0.06, p.to.z), scale(grow * 1.4))), 0, 1, fade * 0.6);
    }
  }
  function ping(targets: string[], tone: PingTone = 'ok') {
    if (disposed || !visible) return;
    const from = nodeAt.get(PING_FROM);
    if (!from) return;
    const still = !running();
    targets.forEach((id, index) => {
      const to = nodeAt.get(id);
      if (!to) return;
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      const flight = still || id === PING_FROM ? 0 : 0.45 + distance / 260;
      pings.push({ from, to, tone, start: clock + (still ? 0 : index * 0.12), flight, arc: 10 + distance * 0.18, still });
    });
    kick();
  }

  function tick(now: number) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const moving = running();
    clock += dt;
    pings = pings.filter(p => clock - p.start < p.flight + (p.still ? STILL_SECONDS : FLASH_SECONDS));
    if (moving) {
      progress += dt / LAP_SECONDS;
      sway += dt;
      // A new trace each time the packet gets back to the gateway.
      if (progress >= 1) { progress -= 1; lap += 1; options.onLap?.(lap); }
    }
    const ease = Math.min(1, dt * 6);
    tilt.x += (target.x - tilt.x) * ease;
    tilt.y += (target.y - tilt.y) * ease;
    if (!dragging) { spin += velocity; velocity *= Math.pow(0.92, dt * 60); }
    draw();
    const settling = dragging || Math.abs(velocity) > 1e-4 || Math.abs(target.x - tilt.x) > 1e-3 || Math.abs(target.y - tilt.y) > 1e-3;
    if (visible && (moving || settling || pings.length)) frame = requestAnimationFrame(tick);
  }
  function kick() {
    if (frame || !visible) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  // Pointer over the hero art leans the model toward it; a drag spins it.
  function onHover(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || dragging) return;
    const rect = (stage ?? canvas).getBoundingClientRect();
    target.x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
    target.y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
    kick();
  }
  function onLeave() { target.x = 0; target.y = 0; kick(); }
  function onDown(event: PointerEvent) {
    if (event.button !== 0) return;
    dragging = { id: event.pointerId, x: event.clientX };
    velocity = 0;
    canvas.setPointerCapture(event.pointerId);
    canvas.dataset.dragging = 'true';
    kick();
  }
  function onMove(event: PointerEvent) {
    if (!dragging || event.pointerId !== dragging.id) return;
    const dx = event.clientX - dragging.x;
    dragging.x = event.clientX;
    spin += dx * 0.012;
    velocity = dx * 0.012;
  }
  function onUp(event: PointerEvent) {
    if (!dragging || event.pointerId !== dragging.id) return;
    dragging = null;
    delete canvas.dataset.dragging;
    kick();
  }

  const hoverTarget = stage ?? canvas;
  hoverTarget.addEventListener('pointermove', onHover);
  hoverTarget.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  const motionObserver = new MutationObserver(kick);
  if (motionRoot) motionObserver.observe(motionRoot, { attributes: true, attributeFilter: ['data-motion'] });
  const sizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { resize(); draw(); });
  sizeObserver?.observe(canvas);
  const viewObserver = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) kick();
  });
  viewObserver?.observe(canvas);

  let disposed = false;
  function onLost(event: Event) { event.preventDefault(); dispose(); options.onLost?.(); }
  canvas.addEventListener('webglcontextlost', onLost);

  resize();
  draw();
  kick();

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    motionObserver.disconnect();
    sizeObserver?.disconnect();
    viewObserver?.disconnect();
    hoverTarget.removeEventListener('pointermove', onHover);
    hoverTarget.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    canvas.removeEventListener('webglcontextlost', onLost);
    if (!gl.isContextLost()) for (const b of buffers) gl.deleteBuffer(b);
  }
  return { dispose, ping };
}
