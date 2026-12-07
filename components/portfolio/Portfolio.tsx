import type { CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight, ShieldCheck, Trophy } from 'lucide-react';
import { portfolio } from '../../content/portfolio';
import { story } from '../../content/story';
import { displayFont, labelFont } from '../../lib/portfolio-fonts';
import PortfolioHeader from './PortfolioHeader';
import ContactForm from './ContactForm';
import ProjectLibrary from './ProjectLibrary';
import SkillsWorkbench from './SkillsWorkbench';
import Circuit3D from './Circuit3D';
import Shell from './Shell';
import { routePath, type Network } from '../../lib/circuit-geometry';
import PortfolioMotion, { MotionToggle } from './PortfolioMotion';
import styles from './portfolio.module.css';

function Chapter({ number, children }: { number: string; children: React.ReactNode }) {
  return <p className={styles.chapter} data-reveal><span>{number}</span>{children}</p>;
}

// Three numbers from further down the page, pulled up front as a readout.
const pitBoard = [
  { value: '80%+', label: 'less manual analysis time', source: 'RAG platform · Siemens Energy' },
  { value: '4,600', label: 'requests during a six-hour live event', source: 'Escape Room Game' },
  { value: 'P1', label: 'Best Personal Project award', source: 'Nosu AI Hackathon · Paemon' },
];

// A stylised signal trace for the chapter 04 pane, drawn like a scope reading.
const speedTrace = 'M0 64 L34 62 L52 24 L118 20 L132 58 L150 66 L176 60 L196 30 L250 26 L264 52 L288 56 L304 34 L332 18 L376 16 L392 44 L420 50';

// An invented network: a packet loops through four labelled nodes, one for each
// chapter of the page, past a hub in the middle. The flat card and the 3D model
// both draw this.
const network: Network = {
  nodes: [
    { id: 'gw', x: 48, y: 228, height: 12 },
    { id: 'edge', x: 150, y: 232, size: 12, height: 9 },
    { id: 'fw', x: 200, y: 180, height: 18 },
    { id: 'app', x: 196, y: 104, size: 12, height: 12 },
    { id: 'db', x: 136, y: 66, size: 16, height: 22 },
    { id: 'log', x: 60, y: 84, size: 12, height: 10 },
    { id: 'soc', x: 36, y: 152, height: 16 },
    { id: 'hub', x: 118, y: 150, size: 20, height: 26 },
  ],
  route: ['gw', 'edge', 'fw', 'app', 'db', 'log', 'soc'],
  links: [['hub', 'gw'], ['hub', 'fw'], ['hub', 'db'], ['hub', 'soc']],
};
const route = routePath(network);
const nodeLabels = [{ label: 'gw', x: 76, y: 214 }, { label: 'fw', x: 206, y: 150 }, { label: 'db', x: 138, y: 94 }, { label: 'soc', x: 64, y: 172 }];

/** The hero artwork: a small network with a packet tracing its loop. Decorative; Circuit3D replaces the map with a model once it can. */
function Circuit() {
  const at = new Map(network.nodes.map(node => [node.id, node]));
  return <div className={styles.circuitCard} aria-hidden="true">
    <svg className={styles.circuitMap} viewBox="0 0 240 300">
      <g transform="translate(14 18) scale(.88)">
      {network.links.map(([a, b]) => <line key={a + b} x1={at.get(a)!.x} y1={at.get(a)!.y} x2={at.get(b)!.x} y2={at.get(b)!.y} className={styles.circuitKerb} />)}
      <path d={route} className={styles.circuitTrack} />
      <path d={route} pathLength={100} className={styles.circuitTrail} />
      {network.nodes.map(node => { const size = node.size ?? 14; return <g key={node.id}><rect x={node.x - size / 2} y={node.y - size / 2} width={size} height={size} rx="2" className={styles.circuitNode} /><rect x={node.x - size / 4} y={node.y - size / 4} width={size / 2} height={size / 2} className={styles.circuitLed} /></g>; })}
      <path d={route} pathLength={100} className={styles.circuitCar} />
      {nodeLabels.map(({ label, x, y }) => <text key={label} x={x} y={y} className={styles.circuitLabel}>{label}</text>)}
      </g>
    </svg>
    <div className={styles.circuitTop}><span>CD/ network</span><span data-lap-count>Trace 01</span></div>
  </div>;
}

// The first-visit boot log, shown while the name types in.
const bootLog = ['Started network.target', 'Mounted /home/chan', 'Loaded profile cs@ucf', 'Started security.service', 'Reached target portfolio'];

export default function Portfolio() {
  return <PortfolioMotion className={`${styles.page} ${displayFont.variable} ${labelFont.variable}`}>
    <a className={styles.skipLink} href="#main-content">Skip to content</a>
    <PortfolioHeader controls={<MotionToggle />} />
    <main id="main-content">
      <section className={styles.hero} aria-labelledby="portfolio-name" data-motion-zone>
        <div className={styles.container}>
          <div className={styles.heroTop}><span>AI / Software / Cybersecurity</span><span>Computer Science at UCF</span></div>
          <div className={styles.nameStage}>
            <div className={styles.startGantry} aria-hidden="true">{bootLog.map((line, index) => <span className={styles.gantryPod} key={line} style={{ '--light': index } as CSSProperties}><i>[ OK ]</i> {line}</span>)}</div>
            <h1 id="portfolio-name" className={styles.heroName} aria-label="Chan Dinh"><span className={styles.nameWord} aria-hidden="true">CHAN</span>{' '}<span className={styles.nameWord} aria-hidden="true">DINH</span><span className={styles.nameDot} aria-hidden="true">.</span></h1>
          </div>
          <div className={styles.heroMain}>
            <div className={`${styles.card} ${styles.heroCard}`} data-title="~/about.md">
              <div className={styles.heroNarrative}>
                <p className={styles.overline}>$ whoami</p>
                <h2 className={styles.heroHeading}>Hi, I’m <em>Chan.</em></h2>
                <p className={styles.heroCopy}>{story.introduction}</p>
                <div className={styles.actions}><a href="#work" className={styles.solidButton}>See my projects <ArrowUpRight size={18} aria-hidden="true" /></a><a href="#story" className={styles.plainLink}>My background <ArrowDown size={17} aria-hidden="true" /></a></div>
              </div>
            </div>
            <figure className={styles.portraitStage} data-reveal="right" data-circuit-stage>
              <div className={styles.portraitArtwork}>
                <div className={styles.speedLines} aria-hidden="true"><i /><i /><i /></div>
                <div className={styles.portraitFrame}>
                  <Circuit />
                </div>
                <Circuit3D network={network} labels={nodeLabels} />
              </div>
              <figcaption className={styles.portraitChips}><span>CS at UCF</span><span>Cybersecurity · Siemens Energy</span><span><Trophy size={13} aria-hidden="true" /> Hackathon award, 2025</span></figcaption>
            </figure>
          </div>
          <ul className={styles.pitBoard} aria-label="Highlights">{pitBoard.map(item => <li className={styles.card} key={item.value} data-reveal><strong>{item.value}</strong><span>{item.label}</span><small>{item.source}</small></li>)}</ul>
          <div className={styles.heroBottom}><span>Currently interning at<br />Siemens Energy</span><a href="#story" aria-label="Continue to my background"><ArrowDown size={20} aria-hidden="true" /></a><span>Four sections below<br /><span className={styles.accent}>01 – 04</span></span></div>
        </div>
      </section>

      <section id="story" className={styles.section} aria-labelledby="foundation-title" data-sector="1">
        <div className={styles.container}><Chapter number="01">Background</Chapter>
          <div className={`${styles.card} ${styles.foundation}`} data-title="~/background.log">
            <h2 id="foundation-title" className={styles.sectionHeading} data-reveal="left">It started with<br /><em>competitive coding.</em></h2>
            <div className={styles.prose} data-reveal="right">{story.foundation.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
            <ol className={styles.foundationDates} data-reveal><li><span>High school</span>Competitive coding</li><li><span>2024–25</span>Mathematical data annotation</li><li><span>2025</span>Mathematics tutoring</li><li><span>Now</span>Computer Science at UCF</li></ol>
          </div>
        </div>
      </section>

      <section id="experience" className={styles.section} aria-labelledby="experience-title" data-sector="2">
        <div className={styles.container}><Chapter number="02">Experience</Chapter>
          <div className={styles.sectionIntro} data-reveal><h2 id="experience-title" className={styles.sectionHeading}>Two internships at<br /><em>Siemens Energy.</em></h2><p>The first was an AI search tool. In the one I’m in now, I build tools for the cybersecurity team.</p></div>
          <div className={styles.experienceList}>{story.experience.map((item, index) => <article className={`${styles.card} ${styles.experience}`} key={item.role} data-title={`~/experience/0${index + 1}`} data-reveal data-tilt>
            <div className={styles.experienceMeta}><span className={styles.datePill}>{item.date}</span><p className={styles.role}>{item.role}<br /><span>Siemens Energy</span></p><p className={styles.itemNumber} aria-hidden="true">0{index + 1}</p></div>
            <div><h3>{item.title}</h3><p className={styles.experienceBody}>{item.body}</p><ul className={styles.tags} aria-label="Technologies and focus">{item.tools.map(tool => <li key={tool}>{tool}</li>)}</ul></div>
          </article>)}</div>
        </div>
      </section>

      <section id="work" className={styles.section} aria-labelledby="work-title" data-sector="3">
        <div className={styles.container}><Chapter number="03">Projects</Chapter><div className={styles.sectionIntro} data-reveal><h2 id="work-title" className={styles.sectionHeading}>Things I’ve<br /><em>built.</em></h2><p>Projects outside my internship. These two were made for a live event and a hackathon.</p></div>
          <div className={styles.projectStories}>{story.projects.map(project => <article id={project.id} className={styles.projectStory} key={project.id}>
            <figure className={styles.projectVisual} data-reveal="image">
              <a className={styles.projectImageFrame} href={project.images[0].src} target="_blank" rel="noopener noreferrer" aria-label={`View ${project.name} image at full size (opens a new tab)`}>
                <div className={styles.projectGlass}>
                  <Image src={project.images[0].src} alt={project.images[0].alt} width={project.images[0].width} height={project.images[0].height} sizes="(max-width: 680px) calc(100vw - 44px), (max-width: 1240px) 46vw, 558px" />
                </div>
                <span className={styles.imageExpand} aria-hidden="true"><ArrowUpRight size={16} /></span>
              </a>
              <figcaption className={styles.projectCaption}><span>{project.index} / {project.images[0].caption}</span><a href={project.source.href} target="_blank" rel="noopener noreferrer">{project.source.label} <ArrowUpRight size={13} aria-hidden="true" /></a></figcaption>
            </figure>
            <div className={`${styles.card} ${styles.projectStoryCopy}`} data-title={`~/projects/${project.id}`} data-reveal="right"><div className={styles.projectMeta}><span>{project.name}</span><span>{project.date}</span></div><h3>{project.title}</h3><p>{project.summary}</p><details><summary>Inside the build <span aria-hidden="true">+</span></summary><p>{project.contribution}</p><ul className={styles.tags} aria-label="Project technologies">{project.tools.map(tool => <li key={tool}>{tool}</li>)}</ul>{project.images.slice(1).map(photo => <figure className={styles.projectDetailPhoto} key={photo.src}><a href={photo.src} target="_blank" rel="noopener noreferrer" aria-label={`View ${photo.caption.toLowerCase()} at full size (opens a new tab)`}><Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 680px) calc(100vw - 44px), 46vw" /></a><figcaption>{photo.caption}</figcaption></figure>)}</details><p className={styles.evidence}>{project.evidence}</p></div>
          </article>)}</div>
          <ProjectLibrary />
          <SkillsWorkbench />
          <Link className={styles.plainLink} href="/play">Smaller experiments are in the playground <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>

      <section id="now" className={styles.section} aria-labelledby="now-title" data-motion-zone data-sector="4">
        <div className={styles.container}><Chapter number="04">Now</Chapter><div className={styles.racingLayout}>
          <div className={`${styles.card} ${styles.racingPoster}`} aria-hidden="true" data-reveal="left">
            <div className={styles.startLights}><i /><i /><i /><i /><i /></div>
            <span className={styles.posterTitle}>RIGHT<br />NOW<span className={styles.racingSlash}>_</span></span>
            <svg className={styles.speedTrace} viewBox="0 0 420 80" preserveAspectRatio="none"><path d={speedTrace} className={styles.traceBase} /><path d={speedTrace} pathLength={1} className={styles.traceLive} /></svg>
            <div className={styles.checkered} />
          </div>
          <div className={styles.racingCopy} data-reveal="right"><ShieldCheck size={28} aria-hidden="true" /><h2 id="now-title">What I’m doing<br /><em>right now.</em></h2><p>{portfolio.now.description}</p><a className={styles.plainLink} href={`mailto:${portfolio.email}`}>{portfolio.now.invitation} <ArrowUpRight size={17} aria-hidden="true" /></a></div>
        </div></div>
      </section>

      <section id="shell" className={styles.section} aria-labelledby="shell-title">
        <div className={styles.container}>
          <div className={styles.sectionIntro} data-reveal><h2 id="shell-title" className={styles.sectionHeading}>Or look around<br /><em>from the keyboard.</em></h2><p>A small shell over this page. Type help to start. cd also scrolls the page to that part.</p></div>
          <div className={`${styles.card} ${styles.shellCard}`} data-title="~/shell" data-reveal><Shell /></div>
        </div>
      </section>

      <section id="contact" className={`${styles.section} ${styles.contactSection}`} aria-labelledby="contact-title">
        <div className={styles.container}><div className={`${styles.card} ${styles.contactGrid}`} data-title="~/contact.sh"><div data-reveal="left"><p className={styles.overline}>$ ./contact</p><h2 id="contact-title" className={styles.sectionHeading}>Get in<br /><em>touch.</em></h2><p>Email is the quickest way to reach me. The form sends me an email too.</p><a className={styles.emailLink} href={`mailto:${portfolio.email}`}>{portfolio.email}<ArrowUpRight size={18} aria-hidden="true" /></a><div className={styles.socialLinks}><a href="https://github.com/chanadinh" target="_blank" rel="noopener noreferrer">GitHub ↗</a><a href="/linkedin" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a><a href="/resume" target="_blank" rel="noopener noreferrer">Résumé ↗</a></div></div><ContactForm /></div></div>
      </section>
    </main>
    <footer className={styles.footer}><Link href="/" className={styles.wordmark}>CD<span>/</span></Link><span>© Chan Dinh</span><a href="https://github.com/chanadinh/next-portfolio" target="_blank" rel="noopener noreferrer">Site code on GitHub ↗</a></footer>
  </PortfolioMotion>;
}
