'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import GlassFilter, { useGlassMap } from './GlassFilter';
import styles from './skills-workbench.module.css';

type Option = { id: string; name: string; verb: string };
type Box = { x: number; y: number; width: number; height: number; track: number; compact: boolean };

// The lens reaches past the label on the left (into the previous option's right
// padding) and above and below it, so the label sits on the flat middle of the
// glass and only the rim, the connector line and the background bend.
const REACH_LEFT = 16;
const REACH_Y = 10;
const TRIM_RIGHT = 4;
const LENS = { radius: 22, bevel: 12, shift: 10, chroma: 0.08 };
// On phones the options sit in two columns with no gutter to borrow: the lens
// barely leaves the column, covers the whole option (its underline too, so the
// rim never bends it), and has a thinner rim so the number and the arrow stay
// on the flat glass. Matches the stylesheet's two-column breakpoint.
const COMPACT = '(max-width: 680px)';
const COMPACT_LENS = { reachLeft: 8, reachY: 8, trimRight: 0, bevel: 8, shift: 8 };

/**
 * The selection indicator for the skill disciplines: a glass lens that springs
 * to the chosen option and bends a highlighted copy of the options beneath it.
 * The radios and labels stay the real controls; this layer is decorative.
 */
export default function GlassSelector({ options }: { options: Option[] }) {
  const lens = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [ready, setReady] = useState(false);
  const [moving, setMoving] = useState(false);
  const map = useGlassMap(box ? { width: box.width, height: box.height, radius: LENS.radius, bevel: box.compact ? COMPACT_LENS.bevel : LENS.bevel } : null);

  useEffect(() => {
    const track = lens.current?.parentElement;
    const group = track?.closest('fieldset');
    if (!track || !group) return;
    const choices = track, fieldset = group;
    let frame = 0;
    let settle: ReturnType<typeof setTimeout> | undefined;
    function measure() {
      const checked = fieldset.querySelector<HTMLInputElement>('input[type=radio]:checked');
      const label = checked && choices.querySelector<HTMLElement>(`label[for="${checked.id}"]`);
      if (!label) return;
      const compact = window.matchMedia(COMPACT).matches;
      const reachLeft = compact ? COMPACT_LENS.reachLeft : REACH_LEFT;
      const reachY = compact ? COMPACT_LENS.reachY : REACH_Y;
      const trimRight = compact ? COMPACT_LENS.trimRight : TRIM_RIGHT;
      setBox({ x: label.offsetLeft - reachLeft, y: label.offsetTop - reachY, width: label.offsetWidth + reachLeft - trimRight, height: label.offsetHeight + reachY * 2, track: choices.offsetWidth, compact });
    }
    measure();
    // With the lens in place it marks the choice, so the plain underline can rest.
    choices.dataset.lens = 'true';
    // Turn on the glide only after the lens has been placed, so it appears in place.
    frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => setReady(true)); });
    // A new choice squishes the lens along its path; it springs back as it lands.
    function choose() {
      measure();
      setMoving(true);
      clearTimeout(settle);
      settle = setTimeout(() => setMoving(false), 180);
    }
    fieldset.addEventListener('change', choose);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(choices);
    return () => { cancelAnimationFrame(frame); clearTimeout(settle); fieldset.removeEventListener('change', choose); observer?.disconnect(); delete choices.dataset.lens; };
  }, []);

  const position = box ? {
    '--lens-x': `${box.x}px`, '--lens-y': `${box.y}px`, '--lens-w': `${box.width}px`, '--lens-h': `${box.height}px`, '--track-w': `${box.track}px`,
  } as CSSProperties : undefined;

  return <span ref={lens} className={styles.glassLens} style={position} data-placed={box ? 'true' : 'false'} data-ready={ready ? 'true' : 'false'} data-moving={moving ? 'true' : 'false'} aria-hidden="true">
    {map && <GlassFilter map={map} shift={box?.compact ? COMPACT_LENS.shift : LENS.shift} chroma={LENS.chroma} />}
    <span className={styles.lensContent} style={map ? { filter: `url(#${map.id})` } : undefined}>
      <span className={`${styles.choices} ${styles.lensCopy}`}>
        {options.map((option, index) => <span className={styles.selector} key={option.id}>
          <span className={styles.stop}><span className={styles.number}>0{index + 1}</span><span className={styles.connector} /></span>
          <span className={styles.discipline}>{option.name}</span>
          <span className={styles.verb}>{option.verb}</span>
        </span>)}
      </span>
    </span>
  </span>;
}
