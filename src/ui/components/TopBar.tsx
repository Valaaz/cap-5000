import type { ReactNode } from 'react';
import styles from './TopBar.module.css';

type Props = { title: string; leading?: ReactNode; children?: ReactNode };

export function TopBar({ title, leading, children }: Props) {
  return (
    <header className={styles.bar}>
      {leading}
      <h1 className={styles.title}>{title}</h1>
      {children}
    </header>
  );
}
