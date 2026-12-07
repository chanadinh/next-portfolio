import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import styles from './portfolio.module.css';

export default function PortfolioHeader({ controls }: { controls?: React.ReactNode }) {
  return <header className={styles.header} data-floating-header>
    <Link href="/" className={styles.wordmark} aria-label="Chan Dinh, home">CD<span aria-hidden="true">/</span></Link>
    <nav aria-label="Portfolio navigation" className={styles.navigation}>
      <span className={styles.navLens} aria-hidden="true" data-nav-lens />
      <Link href="/#story" data-nav-link>About</Link><Link href="/#work" data-nav-link>Projects</Link><Link href="/#now" data-nav-link>Now</Link><Link href="/#shell" data-nav-link>Shell</Link>
    </nav>
    <div className={styles.headerActions}>{controls}<a href="/resume" target="_blank" rel="noopener noreferrer" className={styles.resumeLink}>Résumé <ArrowUpRight size={14} aria-hidden="true" /></a></div>
  </header>;
}
