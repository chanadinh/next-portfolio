'use client';

import { useEffect, useState } from 'react';
import GlassFilter, { useGlassMap } from './GlassFilter';

// Only Chromium bends a backdrop through an SVG filter; elsewhere the header
// keeps its plain frosted blur.
function bendsBackdrop() {
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands;
  return !!brands?.some(item => item.brand === 'Chromium')
    && !matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more)').matches;
}

/**
 * The header's rim bends what scrolls under it, like the edge of a lens. The
 * map is sized to the header and rebuilt only when the header resizes.
 */
export default function HeaderRefraction() {
  const [header, setHeader] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number; radius: number } | null>(null);
  const map = useGlassMap(size ? { ...size, bevel: 14 } : null);

  useEffect(() => {
    const node = document.querySelector<HTMLElement>('[data-floating-header]');
    if (!node || !bendsBackdrop() || typeof ResizeObserver === 'undefined') return;
    setHeader(node);
    // The bar is a pill on wide screens and a rounded card on phones; the map
    // follows the real corner, capped at half the height as CSS caps it.
    const measure = () => {
      const radius = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, node.offsetHeight / 2);
      setSize({ width: node.offsetWidth, height: node.offsetHeight, radius });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!header || !map) return;
    header.style.setProperty('--header-bend', `url(#${map.id})`);
    header.dataset.refract = 'true';
    return () => { header.style.removeProperty('--header-bend'); delete header.dataset.refract; };
  }, [header, map]);

  return map ? <GlassFilter map={map} shift={10} /> : null;
}
