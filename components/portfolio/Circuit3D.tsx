'use client';

import { useEffect, useRef } from 'react';
import styles from './portfolio.module.css';
import type { Network } from '../../lib/circuit-geometry';

type Label = { label: string; x: number; y: number };

/**
 * The hero network as a 3D model you can lean and spin. The flat SVG card
 * underneath stays until the first 3D frame is drawn, and comes back if WebGL
 * is missing, the context is lost, or the system asks for forced colours.
 * The renderer loads once the page is idle, so it never delays the first paint.
 */
export default function Circuit3D({ network, labels }: { network: Network; labels: Label[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labelLayer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = canvas.current;
    const stage = node?.closest<HTMLElement>('[data-circuit-stage]');
    if (!node || !stage || matchMedia('(forced-colors: active)').matches) return;
    let dispose: (() => void) | null = null;
    let cancelled = false;
    const lapCount = stage.querySelector<HTMLElement>('[data-lap-count]');
    const original = lapCount?.textContent ?? '';

    function start() {
      import('../../lib/circuit-scene').then(({ mountCircuitScene }) => {
        if (cancelled || !node || !stage) return;
        const spans = Array.from(labelLayer.current?.children ?? []) as HTMLElement[];
        dispose = mountCircuitScene({
          canvas: node,
          network,
          labels: labels.map((label, index) => ({ element: spans[index], x: label.x, y: label.y })).filter(label => label.element),
          motionRoot: stage.closest<HTMLElement>('[data-portfolio-motion]'),
          stage,
          onReady: () => { stage.dataset.circuit = '3d'; },
          onLap: lap => { if (lapCount) lapCount.textContent = `Trace ${String(lap).padStart(2, '0')}`; },
          onLost: () => { delete stage.dataset.circuit; },
        });
      }).catch(() => { /* The flat card stays. */ });
    }

    const idle = typeof requestIdleCallback === 'function';
    const handle = idle ? requestIdleCallback(start, { timeout: 2000 }) : setTimeout(start, 800);
    return () => {
      cancelled = true;
      if (idle) cancelIdleCallback(handle as number);
      else clearTimeout(handle);
      dispose?.();
      delete stage.dataset.circuit;
      if (lapCount) lapCount.textContent = original;
    };
  }, [network, labels]);

  return <>
    <canvas ref={canvas} className={styles.circuit3d} aria-hidden="true" />
    <div ref={labelLayer} className={styles.circuit3dLabels} aria-hidden="true">{labels.map(({ label }) => <span key={label}>{label}</span>)}</div>
  </>;
}
