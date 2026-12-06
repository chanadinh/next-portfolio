'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { mountPortfolioMotion } from '../../lib/portfolio-motion';
import { mountFloatingHeader } from '../../lib/floating-header';
import styles from './portfolio.module.css';

const SECTORS = [1, 2, 3, 4];

export default function PortfolioMotion({ children, className }: { children: ReactNode; className: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    const unmountMotion = mountPortfolioMotion(root.current);
    const unmountHeader = mountFloatingHeader(root.current);
    return () => { unmountMotion(); unmountHeader(); };
  }, []);
  return <div ref={root} className={className} data-portfolio-motion data-motion="paused">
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

export function MotionToggle() {
  return <button className={styles.motionToggle} type="button" data-motion-toggle aria-label="Pause animations" aria-pressed="false" hidden>
    <span className={styles.motionGlyph} aria-hidden="true"><i /><i /><i /></span><span data-motion-label>Pause motion</span>
  </button>;
}
