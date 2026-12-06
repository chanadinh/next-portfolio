'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { mountPortfolioMotion } from '../../lib/portfolio-motion';
import { mountFloatingHeader } from '../../lib/floating-header';
import GlassFilter, { useGlassMap } from './GlassFilter';
import Aurora from './Aurora';
import HeaderRefraction from './HeaderRefraction';
import styles from './portfolio.module.css';

const SECTORS = [1, 2, 3, 4];
// The switch thumb is a small lens: 22 x 16 inside a 38 x 20 track.
const THUMB_LENS = { width: 22, height: 16, radius: 8, bevel: 6 };

export default function PortfolioMotion({ children, className }: { children: ReactNode; className: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    const unmountMotion = mountPortfolioMotion(root.current);
    const unmountHeader = mountFloatingHeader(root.current);
    return () => { unmountMotion(); unmountHeader(); };
  }, []);
  return <div ref={root} className={className} data-portfolio-motion data-motion="paused">
    <Aurora />
    <HeaderRefraction />
    <div className={styles.scrollProgress} data-scroll-progress aria-hidden="true">
      {SECTORS.map(sector => <span className={styles.sector} key={sector}><i data-sector-fill /></span>)}
    </div>
    <div className={styles.lapChip} aria-hidden="true">
      <span className={styles.lapLabel} data-lap-label>Lap</span>
      <span className={styles.lapSectors}>{SECTORS.map(sector => <i key={sector} data-sector-mark>S{sector}</i>)}</span>
      <strong className={styles.lapTime} data-lap-time>0:00.0</strong>
    </div>
    {children}
  </div>;
}

function SwitchBars() {
  return <span className={styles.switchBars}><i /><i /><i /><i /><i /></span>;
}

/**
 * Motion on/off as a glass switch. The thumb bends a brighter copy of the track,
 * equalizer bars included, so it reads as a moving highlight as it slides.
 */
export function MotionToggle() {
  const map = useGlassMap(THUMB_LENS);
  return <button className={styles.motionToggle} type="button" data-motion-toggle aria-label="Pause animations" aria-pressed="false" hidden>
    <span className={styles.motionSwitch} aria-hidden="true">
      <span className={styles.switchTrack}><SwitchBars /></span>
      <span className={styles.switchThumb}>
        {map && <GlassFilter map={map} shift={4} />}
        <span className={styles.switchLens} style={map ? { filter: `url(#${map.id})` } : undefined}>
          <span className={`${styles.switchTrack} ${styles.switchCopy}`}><SwitchBars /></span>
        </span>
      </span>
    </span>
    <span data-motion-label>Motion on</span>
  </button>;
}
