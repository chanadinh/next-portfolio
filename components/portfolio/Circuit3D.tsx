'use client';

import { useEffect, useRef } from 'react';
import styles from './portfolio.module.css';
import type { Network } from '../../lib/circuit-geometry';
import type { CircuitScene } from '../../lib/circuit-scene';
import { SIGNAL_EVENT, type Signal } from '../../lib/portfolio-shell';

type Label = { label: string; x: number; y: number };

// How long a lit node or label stays lit, and how long a label waits for the probe to land.
const LIT_MS = 1400;
const LAND_MS = 520;

/**
 * The hero network as a 3D model you can lean and spin. The flat SVG card
 * underneath stays until the first 3D frame is drawn, and comes back if WebGL
 * is missing, the context is lost, or the system asks for forced colours.
 * The renderer loads once the page is idle, so it never delays the first paint.
 * Commands typed in the hero terminal light the nodes they touch: a probe in
 * 3D, or the node itself on the flat card.
 */
export default function Circuit3D({ network, labels }: { network: Network; labels: Label[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labelLayer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = canvas.current;
    const stage = node?.closest<HTMLElement>('[data-circuit-stage]');
    if (!node || !stage) return;
    let scene: CircuitScene | null = null;
    let cancelled = false;
    const lapCount = stage.querySelector<HTMLElement>('[data-lap-count]');
    const original = lapCount?.textContent ?? '';
    const timers = new Set<number>();

    function later(run: () => void, ms: number) {
      const id = window.setTimeout(() => { timers.delete(id); run(); }, ms);
      timers.add(id);
    }
    function light(element: Element | null | undefined, tone: Signal['tone'], delay: number) {
      if (!(element instanceof HTMLElement || element instanceof SVGElement)) return;
      later(() => {
        element.dataset.lit = tone;
        const stamp = String(performance.now());
        element.dataset.litAt = stamp;
        later(() => { if (element.dataset.litAt === stamp) { delete element.dataset.lit; delete element.dataset.litAt; } }, LIT_MS);
      }, delay);
    }
    function onSignal(event: Event) {
      const { nodes, tone } = (event as CustomEvent<Signal>).detail;
      const live = scene !== null && stage!.dataset.circuit === '3d';
      const still = stage!.closest('[data-motion=paused]') !== null;
      if (live) scene!.ping(nodes, tone);
      nodes.forEach((id, index) => {
        const delay = live && !still ? LAND_MS + index * 120 : 0;
        if (!live) light(stage!.querySelector(`svg [data-node="${id}"]`), tone, delay);
        light(labelLayer.current?.querySelector(`[data-node="${id}"]`), tone, delay);
      });
    }
    window.addEventListener(SIGNAL_EVENT, onSignal);

    function start() {
      import('../../lib/circuit-scene').then(({ mountCircuitScene }) => {
        if (cancelled || !node || !stage) return;
        const spans = Array.from(labelLayer.current?.children ?? []) as HTMLElement[];
        scene = mountCircuitScene({
          canvas: node,
          network,
          labels: labels.map((label, index) => ({ element: spans[index], x: label.x, y: label.y })).filter(label => label.element),
          motionRoot: stage.closest<HTMLElement>('[data-portfolio-motion]'),
          stage,
          onReady: () => { stage.dataset.circuit = '3d'; },
          onLap: lap => { if (lapCount) lapCount.textContent = `Trace ${String(lap).padStart(2, '0')}`; },
          onLost: () => { delete stage.dataset.circuit; scene = null; },
        });
      }).catch(() => { /* The flat card stays. */ });
    }

    const flat = matchMedia('(forced-colors: active)').matches;
    const idle = typeof requestIdleCallback === 'function';
    const handle = flat ? 0 : idle ? requestIdleCallback(start, { timeout: 2000 }) : setTimeout(start, 800);
    return () => {
      cancelled = true;
      window.removeEventListener(SIGNAL_EVENT, onSignal);
      timers.forEach(id => window.clearTimeout(id));
      if (!flat) {
        if (idle) cancelIdleCallback(handle as number);
        else clearTimeout(handle);
      }
      scene?.dispose();
      delete stage.dataset.circuit;
      if (lapCount) lapCount.textContent = original;
    };
  }, [network, labels]);

  return <>
    <canvas ref={canvas} className={styles.circuit3d} aria-hidden="true" />
    <div ref={labelLayer} className={styles.circuit3dLabels} aria-hidden="true">{labels.map(({ label }) => <span key={label} data-node={label}>{label}</span>)}</div>
  </>;
}
