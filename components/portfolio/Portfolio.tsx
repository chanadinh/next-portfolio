import type { CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight, Flag, Gauge } from 'lucide-react';
import { portfolio } from '../../content/portfolio';
import { story } from '../../content/story';
import { displayFont, labelFont } from '../../lib/portfolio-fonts';
import PortfolioHeader from './PortfolioHeader';
import ContactForm from './ContactForm';
import ProjectLibrary from './ProjectLibrary';
import SkillsWorkbench from './SkillsWorkbench';
import GlassRefract from './GlassRefract';
import PortfolioMotion, { MotionToggle } from './PortfolioMotion';
import styles from './portfolio.module.css';

function Chapter({ number, children }: { number: string; children: React.ReactNode }) {
  return <p className={styles.chapter} data-reveal><span>{number}</span>{children}</p>;
}

// Highlights already told elsewhere on the page, pulled up front like a pit board.
const pitBoard = [
  { value: '80%+', label: 'less manual analysis time', source: 'RAG platform · Siemens Energy' },
  { value: '4,600', label: 'requests in a six-hour live event', source: 'Escape Room Game' },
  { value: 'P1', label: 'Best Personal Project', source: 'Nosu AI Hackathon · Paemon' },
];

// A stylised speed trace for the approach card: straights, braking, corners.
const speedTrace = 'M0 64 L34 62 L52 24 L118 20 L132 58 L150 66 L176 60 L196 30 L250 26 L264 52 L288 56 L304 34 L332 18 L376 16 L392 44 L420 50';

// An invented circuit, split into four sectors: one for each chapter of the page.
const circuit = 'M50 236 L176 236 Q208 236 206 204 L200 140 Q198 118 214 104 Q228 90 214 72 Q198 54 172 64 L104 92 Q84 100 78 80 Q72 58 50 62 Q30 66 32 92 L36 150 Q38 172 58 178 Q74 184 64 200 L44 224 Q38 236 50 236 Z';
const sectorLabels = [{ label: 'S1', x: 128, y: 222 }, { label: 'S2', x: 162, y: 204 }, { label: 'S3', x: 140, y: 106 }, { label: 'S4', x: 56, y: 132 }];

/** The hero artwork: a lap of a glass circuit, with a car running the racing line. Decorative. */
function Circuit() {
  return <div className={styles.circuitCard} aria-hidden="true">
    <svg className={styles.circuitMap} viewBox="0 0 240 300">
      <defs><pattern id="circuit-flag" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="2" height="2" fill="#14151b" /><rect x="2" y="2" width="2" height="2" fill="#14151b" /><rect x="2" width="2" height="2" fill="#fff" /><rect y="2" width="2" height="2" fill="#fff" /></pattern></defs>
      <g transform="translate(14 22) scale(.88)">
      <path d={circuit} className={styles.circuitKerb} />
      <path d={circuit} className={styles.circuitTrack} />
      <path d={circuit} pathLength={100} className={styles.circuitSectors} />
      <rect x="84" y="228" width="8" height="16" rx="1" fill="url(#circuit-flag)" />
      <path d={circuit} pathLength={100} className={styles.circuitTrail} />
      <path d={circuit} pathLength={100} className={styles.circuitCar} />
      {sectorLabels.map(({ label, x, y }) => <text key={label} x={x} y={y} className={styles.circuitLabel}>{label}</text>)}
      </g>
    </svg>
    <div className={styles.circuitTop}><span>CD/ Circuit</span><span>Lap 01</span></div>
    <div className={styles.circuitBottom}><span>Four sectors.<br />One story.</span></div>
  </div>;
}

export default function Portfolio() {
  return <PortfolioMotion className={`${styles.page} ${displayFont.variable} ${labelFont.variable}`}>
    <a className={styles.skipLink} href="#main-content">Skip to content</a>
    <PortfolioHeader controls={<MotionToggle />} />
    <main id="main-content">
      <section className={styles.hero} aria-labelledby="portfolio-name" data-motion-zone>
        <div className={styles.container}>
          <div className={styles.heroTop}><span>AI / Software / Cybersecurity</span><span>Independent mind. Collaborative work.</span></div>
          <div className={styles.nameStage}>
            <div className={styles.startGantry} aria-hidden="true">{[0, 1, 2, 3, 4].map(light => <span className={styles.gantryPod} key={light} style={{ '--light': light } as CSSProperties}><i /><i /></span>)}</div>
            <h1 id="portfolio-name" className={styles.heroName} aria-label="Chan Dinh"><span className={styles.nameWord} aria-hidden="true">CHAN</span>{' '}<span className={styles.nameWord} aria-hidden="true">DINH</span><span className={styles.nameDot} aria-hidden="true">.</span></h1>
          </div>
          <div className={styles.heroMain}>
            <div className={`${styles.glass} ${styles.heroCard}`}>
              <div className={styles.heroNarrative}>
                <p className={styles.overline}>The person behind the projects</p>
                <h2 className={styles.heroHeading}>Driven by <em>curiosity.</em></h2>
                <p className={styles.heroCopy}>{story.introduction}</p>
                <div className={styles.actions}><a href="#work" className={styles.solidButton}>Explore my work <ArrowUpRight size={18} aria-hidden="true" /></a><a href="#story" className={styles.plainLink}>Read the story <ArrowDown size={17} aria-hidden="true" /></a></div>
              </div>
            </div>
            <figure className={styles.portraitStage} data-reveal="right">
              <div className={styles.portraitArtwork}>
                <div className={styles.speedLines} aria-hidden="true"><i /><i /><i /></div>
                <GlassRefract className={styles.portraitFrame} radius={30} bevel={26} shift={16} chroma={0.12}>
                  <Circuit />
                </GlassRefract>
              </div>
              <figcaption className={styles.portraitChips}><span>CS at UCF</span><span>Cybersecurity · Siemens Energy</span><span><Gauge size={13} aria-hidden="true" /> Engineered for pace</span></figcaption>
            </figure>
          </div>
          <ul className={styles.pitBoard} aria-label="Highlights">{pitBoard.map(item => <li className={styles.glass} key={item.value} data-reveal><strong>{item.value}</strong><span>{item.label}</span><small>{item.source}</small></li>)}</ul>
          <div className={styles.heroBottom}><span>From mathematics to systems.<br />From ideas to things people use.</span><a href="#story" aria-label="Continue to the first chapter"><ArrowDown size={20} aria-hidden="true" /></a><span>Scroll to follow the story<br /><span className={styles.accent}>01 — 04</span></span></div>
        </div>
      </section>

      <section id="story" className={styles.section} aria-labelledby="foundation-title" data-sector="1">
        <div className={styles.container}><Chapter number="01">Understand it. Then explain it.</Chapter>
          <div className={`${styles.glass} ${styles.foundation}`}>
            <h2 id="foundation-title" className={styles.sectionHeading} data-reveal="left">Before the code,<br />there’s a <em>question.</em></h2>
            <div className={styles.prose} data-reveal="right">{story.foundation.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
            <ol className={styles.foundationDates} data-reveal><li><span>2024–25</span>Mathematical data annotation</li><li><span>2025</span>Mathematics tutoring</li><li><span>Now</span>Computer Science at UCF</li></ol>
          </div>
        </div>
      </section>

      <section id="experience" className={styles.section} aria-labelledby="experience-title" data-sector="2">
        <div className={styles.container}><Chapter number="02">Build for the people doing the work.</Chapter>
          <div className={styles.sectionIntro} data-reveal><h2 id="experience-title" className={styles.sectionHeading}>The theory meets<br /><em>the real world.</em></h2><p>At Siemens Energy, my work has grown from finding information with AI to building tools for cybersecurity workflows.</p></div>
          <div className={styles.experienceList}>{story.experience.map((item, index) => <article className={`${styles.glass} ${styles.experience}`} key={item.role} data-reveal data-tilt>
            <div className={styles.experienceMeta}><span className={styles.datePill}>{item.date}</span><p className={styles.role}>{item.role}<br /><span>Siemens Energy</span></p><p className={styles.itemNumber} aria-hidden="true">0{index + 1}</p></div>
            <div><h3>{item.title}</h3><p className={styles.experienceBody}>{item.body}</p><ul className={styles.tags} aria-label="Technologies and focus">{item.tools.map(tool => <li key={tool}>{tool}</li>)}</ul></div>
          </article>)}</div>
          <p className={styles.bridge} data-reveal>The work changes. The thread stays the same:<br /><strong>make complex systems useful to people.</strong></p>
        </div>
      </section>

      <section id="work" className={styles.section} aria-labelledby="work-title" data-sector="3">
        <div className={styles.container}><Chapter number="03">Put it in people’s hands.</Chapter><div className={styles.sectionIntro} data-reveal><h2 id="work-title" className={styles.sectionHeading}>Made to work.<br /><em>Made to be used.</em></h2><p>Alongside my internship work, I build projects that connect people, interfaces, and the systems behind them.</p></div>
          <div className={styles.projectStories}>{story.projects.map(project => <article id={project.id} className={styles.projectStory} key={project.id}>
            <figure className={styles.projectVisual} data-reveal="image">
              <a className={styles.projectImageFrame} href={project.images[0].src} target="_blank" rel="noopener noreferrer" aria-label={`View ${project.name} image at full size (opens a new tab)`}>
                <GlassRefract className={styles.projectGlass} radius={26} bevel={22} shift={14} chroma={0.1}>
                  <Image src={project.images[0].src} alt={project.images[0].alt} width={project.images[0].width} height={project.images[0].height} sizes="(max-width: 680px) calc(100vw - 44px), (max-width: 1240px) 46vw, 558px" />
                </GlassRefract>
                <span className={styles.imageExpand} aria-hidden="true"><ArrowUpRight size={16} /></span>
              </a>
              <figcaption className={styles.projectCaption}><span>{project.index} / {project.images[0].caption}</span><a href={project.source.href} target="_blank" rel="noopener noreferrer">{project.source.label} <ArrowUpRight size={13} aria-hidden="true" /></a></figcaption>
            </figure>
            <div className={`${styles.glass} ${styles.projectStoryCopy}`} data-reveal="right"><div className={styles.projectMeta}><span>{project.name}</span><span>{project.date}</span></div><h3>{project.title}</h3><p>{project.summary}</p><details><summary>Inside the build <span aria-hidden="true">+</span></summary><p>{project.contribution}</p><ul className={styles.tags} aria-label="Project technologies">{project.tools.map(tool => <li key={tool}>{tool}</li>)}</ul>{project.images.slice(1).map(photo => <figure className={styles.projectDetailPhoto} key={photo.src}><a href={photo.src} target="_blank" rel="noopener noreferrer" aria-label={`View ${photo.caption.toLowerCase()} at full size (opens a new tab)`}><Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 680px) calc(100vw - 44px), 46vw" /></a><figcaption>{photo.caption}</figcaption></figure>)}</details><p className={styles.evidence}>{project.evidence}</p></div>
          </article>)}</div>
          <ProjectLibrary />
          <SkillsWorkbench />
          <Link className={styles.plainLink} href="/play">Small experiments live in the playground <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>

      <section id="approach" className={styles.section} aria-labelledby="approach-title" data-motion-zone data-sector="4">
        <div className={styles.container}><Chapter number="04">Small gains, every lap.</Chapter><div className={styles.racingLayout}>
          <div className={`${styles.glass} ${styles.racingPoster}`} aria-hidden="true" data-reveal="left">
            <div className={styles.startLights}><i /><i /><i /><i /><i /></div>
            <span className={styles.posterTitle}>FULL<br />PACE<span className={styles.racingSlash}>/</span></span>
            <svg className={styles.speedTrace} viewBox="0 0 420 80" preserveAspectRatio="none"><path d={speedTrace} className={styles.traceBase} /><path d={speedTrace} pathLength={1} className={styles.traceLive} /></svg>
            <div className={styles.checkered} />
            <small>MEASURE. ITERATE. STRATEGIZE. TOGETHER.</small>
          </div>
          <div className={styles.racingCopy} data-reveal="right"><Flag size={28} aria-hidden="true" /><h2 id="approach-title">Built for pace.<br /><em>Tuned by data.</em></h2><p>{portfolio.approach.description}</p><a className={styles.plainLink} href={`mailto:${portfolio.email}?subject=${encodeURIComponent('Let’s build something')}`}>{portfolio.approach.invitation} <ArrowUpRight size={17} aria-hidden="true" /></a></div>
        </div></div>
      </section>

      <section id="contact" className={`${styles.section} ${styles.contactSection}`} aria-labelledby="contact-title">
        <div className={styles.container}><div className={`${styles.glass} ${styles.contactGrid}`}><div data-reveal="left"><p className={styles.overline}>The next chapter</p><h2 id="contact-title" className={styles.sectionHeading}>What should<br />we <em>build next?</em></h2><p>Have an AI, software, or cybersecurity problem to work on? I’d like to hear about it.</p><a className={styles.emailLink} href={`mailto:${portfolio.email}`}>{portfolio.email}<ArrowUpRight size={18} aria-hidden="true" /></a><div className={styles.socialLinks}><a href="https://github.com/chanadinh" target="_blank" rel="noopener noreferrer">GitHub ↗</a><a href="/linkedin" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a><a href="/resume" target="_blank" rel="noopener noreferrer">Résumé ↗</a></div></div><ContactForm /></div></div>
      </section>
    </main>
    <footer className={styles.footer}><Link href="/" className={styles.wordmark}>CD<span>/</span></Link><span>AI. Software. Cybersecurity. Built for pace.</span><a href="https://github.com/chanadinh/next-portfolio" target="_blank" rel="noopener noreferrer">Built by Chan Dinh ↗</a></footer>
  </PortfolioMotion>;
}
