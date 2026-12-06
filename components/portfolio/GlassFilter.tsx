'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { lensMapUrl, type LensSpec } from '../../lib/glass-map';

export type GlassMap = { id: string; url: string; width: number; height: number };

/**
 * Builds the displacement map for a lens once its size is known, and again only
 * when the shape changes, never when the lens merely moves. Safari caches filter
 * output by id, so every new map gets a fresh id.
 */
export function useGlassMap(spec: LensSpec | null): GlassMap | null {
  const base = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const version = useRef(0);
  const [map, setMap] = useState<GlassMap | null>(null);
  const width = spec ? Math.round(spec.width) : 0;
  const height = spec ? Math.round(spec.height) : 0;
  const radius = spec?.radius ?? 0;
  const bevel = spec?.bevel ?? 0;
  useEffect(() => {
    if (!width || !height) return;
    let url: string | null = null;
    try { url = lensMapUrl({ width, height, radius, bevel }); } catch { /* Without canvas the copy shows unbent. */ }
    if (!url) return;
    version.current += 1;
    setMap({ id: `glass-${base}-${version.current}`, url, width, height });
  }, [base, width, height, radius, bevel]);
  return map;
}

/**
 * The SVG filter for one lens: the content is displaced three times at slightly
 * different strengths, one per colour channel, which leaves a faint fringe along
 * the rim. The content behind it should be opaque so the channels add cleanly.
 */
export default function GlassFilter({ map, shift, chroma = 0 }: { map: GlassMap; shift: number; chroma?: number }) {
  const scale = shift * 2;
  const channels = [
    { key: 'r', scale: scale * (1 + chroma), matrix: '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0' },
    { key: 'g', scale, matrix: '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0' },
    { key: 'b', scale: scale * (1 - chroma), matrix: '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0' },
  ];
  return <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
    <filter id={map.id} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
      <feImage href={map.url} x="0" y="0" width={map.width} height={map.height} preserveAspectRatio="none" result="map" />
      {chroma > 0 ? <>
        {channels.map(channel => <feDisplacementMap key={`d${channel.key}`} in="SourceGraphic" in2="map" scale={channel.scale} xChannelSelector="R" yChannelSelector="G" result={`d${channel.key}`} />)}
        {channels.map(channel => <feColorMatrix key={channel.key} in={`d${channel.key}`} type="matrix" values={channel.matrix} result={channel.key} />)}
        <feComposite in="r" in2="g" operator="arithmetic" k2="1" k3="1" result="rg" />
        <feComposite in="rg" in2="b" operator="arithmetic" k2="1" k3="1" />
      </> : <feDisplacementMap in="SourceGraphic" in2="map" scale={scale} xChannelSelector="R" yChannelSelector="G" />}
    </filter>
  </svg>;
}
