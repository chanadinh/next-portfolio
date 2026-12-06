import { CloudSun } from 'lucide-react';
import Link from 'next/link';
import EditorialShell, { PageIntro } from '../../components/portfolio/EditorialShell';
import styles from '../../components/portfolio/editorial.module.css';

export default function WeatherPage() {
  return <EditorialShell><main id="page-content" className={styles.container}>
    <PageIntro label="Playground / Weather" title="Weather">A weather dashboard I haven’t finished.</PageIntro>
    <section className={`${styles.paper} ${styles.weather}`} aria-labelledby="weather-heading">
      <div className={styles.weatherSymbol} aria-hidden="true"><CloudSun /></div>
      <div><p className={styles.eyebrow}>Not finished</p><h2 id="weather-heading">Coming later.</h2><p>Live conditions and forecasts aren’t available yet.</p><div className={styles.actions}><Link href="/play" className={styles.button}>See the other experiments ↗</Link></div></div>
    </section>
  </main></EditorialShell>;
}
