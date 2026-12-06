import styles from './aurora.module.css';

/** The lit background every glass surface sits on. Decorative only. */
export default function Aurora() {
  return <div className={styles.aurora} aria-hidden="true"><div className={styles.shift}><i /><i /><i /><i /></div></div>;
}
