import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import styles from './portfolio.module.css';

export default function PortfolioHeader({ controls }: { controls?: React.ReactNode }) {
  return <header className={styles.header} data-floating-header>
    <Link href="/" className={styles.wordmark} aria-label="Chan Dinh, home">CD<span aria-hidden="true">/</span></Link>
    <nav aria-label="Portfolio navigation" className={styles.navigation}>
      <Link href="/#story">The story</Link><Link href="/#work">Selected work</Link><Link href="/#approach">How I work</Link>
    </nav>
    <div className={styles.headerActions}>{controls}<a href="/resume" target="_blank" rel="noopener noreferrer" className={styles.resumeLink}>Résumé <ArrowUpRight size={14} aria-hidden="true" /></a></div>
  </header>;
}
