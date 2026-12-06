'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import GlassFilter, { useGlassMap } from './GlassFilter';

/**
 * Puts its content behind a thick slab of glass: the rim bends the content's
 * own pixels inward, like the edge of a lens. The map follows the element's
 * size, so it is rebuilt on resize only. Without the map the content shows
 * as it is.
 */
export default function GlassRefract({ children, className, radius, bevel = 22, shift = 14, chroma = 0.1 }: {
  children: ReactNode; className?: string; radius: number; bevel?: number; shift?: number; chroma?: number;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const map = useGlassMap(size ? { ...size, radius, bevel } : null);

  useEffect(() => {
    const node = element.current;
    if (!node) return;
    const measure = () => setSize({ width: node.offsetWidth, height: node.offsetHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // The outer element clips to the rounded shape; the inner one is refracted.
  // Filtering after the clip would pull the empty corners into the image and
  // push bent pixels outside the shape.
  return <>
    {map && <GlassFilter map={map} shift={shift} chroma={chroma} />}
    <div ref={element} className={className}>
      <div style={map ? { filter: `url(#${map.id})` } : undefined}>{children}</div>
    </div>
  </>;
}
