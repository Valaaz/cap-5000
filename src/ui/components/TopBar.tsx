import type { ReactNode } from 'react';
import styles from './TopBar.module.css';

export function TopBar({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className={styles.bar}>
      <h1 className={styles.title}>{title}</h1>
      {children}
    </header>
  );
}
