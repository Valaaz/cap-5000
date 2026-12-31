import { Component, type ReactNode } from 'react';
import { loadStore, saveStore } from '../../data/storage';
import { t } from '../../i18n';
import { Button } from './Button';
import styles from './Crash.module.css';

type Props = { children: ReactNode; reload?: () => void };

/** What a screen that cannot be drawn leaves: restart, or leave the room that breaks it. */
export class Crash extends Component<Props, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) return this.props.children;
    const reload = this.props.reload ?? (() => location.reload());
    const { store } = loadStore(localStorage);
    const code = store.room?.code;
    return (
      <main className={styles.screen}>
        <p className={styles.problem}>{t('crashed')}</p>
        <Button variant="primary" onClick={reload}>{t('restart')}</Button>
        {code && (
          <Button onClick={() => {
            // Told to the server at the next start.
            saveStore(localStorage, { ...store, room: undefined, toQuit: [...(store.toQuit ?? []), code] });
            reload();
          }}>{t('leaveShared')}</Button>
        )}
      </main>
    );
  }
}
