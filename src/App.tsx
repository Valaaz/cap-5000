import '@fontsource/bungee';
import '@fontsource/lilita-one';
import './ui/theme/tokens.css';

import { useLayoutEffect, useState } from 'react';
import styles from './App.module.css';
import { t } from './i18n';
import { useBackClose } from './state/useBackClose';
import { useGame } from './state/useGame';
import { useStore } from './state/useStore';
import { GameScreen } from './ui/screens/GameScreen';
import { LeaderboardScreen } from './ui/screens/LeaderboardScreen';
import { SetupScreen } from './ui/screens/SetupScreen';
import { TableScreen } from './ui/screens/TableScreen';
import { InstallHelpSheet, needsInstallHelp } from './ui/sheets/InstallHelpSheet';
import { useTheme } from './ui/theme/useTheme';

type Screen = 'game' | 'setup' | 'leaderboard' | 'table';

export function App() {
  const { store, corrupted, saveFailed, startGame, updateGame, setPrefs } = useStore();
  const api = useGame(store.current, updateGame);
  const [screen, setScreen] = useState<Screen>('game');
  useTheme(store.prefs.theme);
  // A new screen starts at its top, not where the previous one was scrolled to.
  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0;
    document.documentElement.scrollLeft = 0;
  }, [screen]);
  // One layer per level: the table sits above the leaderboard.
  useBackClose(!!api && (screen === 'leaderboard' || screen === 'table'), () => setScreen('game'));
  useBackClose(!!api && screen === 'table', () => setScreen('leaderboard'));
  useBackClose(!!api && screen === 'setup', () => setScreen('game'));

  const warning = saveFailed ? t('saveFailed') : corrupted ? t('corrupted') : null;

  function renderScreen() {
    if (!api || screen === 'setup')
      return (
        <SetupScreen
          initialNames={api?.state.order.map((id) => api.state.players[id]).filter((p) => !p.removed).map((p) => p.name)}
          onResume={api ? () => setScreen('game') : undefined}
          onStart={(names, settings) => { startGame(names, settings); setScreen('game'); }}
        />
      );
    if (screen === 'leaderboard')
      return (
        <LeaderboardScreen api={api} theme={store.prefs.theme} onTheme={(theme) => setPrefs({ theme })}
          onBack={() => setScreen('game')} onTable={() => setScreen('table')} onNewGame={() => setScreen('setup')} />
      );
    if (screen === 'table') return <TableScreen api={api} onBack={() => setScreen('leaderboard')} />;
    return <GameScreen api={api} onLeaderboard={() => setScreen('leaderboard')} onNewGame={() => setScreen('setup')} />;
  }

  return (
    <>
      {warning && <p role="alert" className={styles.warning}>{warning}</p>}
      {renderScreen()}
      {!store.prefs.installHelpSeen && needsInstallHelp() && (
        <InstallHelpSheet onClose={() => setPrefs({ installHelpSeen: true })} />
      )}
    </>
  );
}
