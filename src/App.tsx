import '@fontsource/bungee';
import '@fontsource/lilita-one';
import './ui/theme/tokens.css';

import { useState } from 'react';
import styles from './App.module.css';
import { t } from './i18n';
import { useBackClose } from './state/useBackClose';
import { useGame } from './state/useGame';
import { useStore } from './state/useStore';
import { pastGames } from './state/pastGames';
import { readDraft } from './state/setupDraft';
import { GameScreen } from './ui/screens/GameScreen';
import { HistoryScreen } from './ui/screens/HistoryScreen';
import { HomeScreen } from './ui/screens/HomeScreen';
import { PastGameScreen } from './ui/screens/PastGameScreen';
import { LeaderboardScreen } from './ui/screens/LeaderboardScreen';
import { SetupScreen } from './ui/screens/SetupScreen';
import { TableScreen } from './ui/screens/TableScreen';
import { InstallHelpSheet, needsInstallHelp } from './ui/sheets/InstallHelpSheet';
import { useTheme } from './ui/theme/useTheme';

type Screen = 'home' | 'game' | 'setup' | 'leaderboard' | 'table' | 'history' | 'past';

export function App() {
  const { store, corrupted, saveFailed, startGame, updateGame, setPrefs } = useStore();
  const api = useGame(store.current, updateGame);
  const [screen, setScreen] = useState<Screen>(() => (readDraft() ? 'setup' : 'home'));
  const [pastId, setPastId] = useState<string | null>(null);
  useTheme(store.prefs.theme);
  // One layer per level: home, then a screen, then what sits above it.
  useBackClose(screen !== 'home', () => setScreen('home'));
  useBackClose(screen === 'leaderboard' || screen === 'table' || screen === 'past',
    () => setScreen(screen === 'past' ? 'history' : 'game'));
  useBackClose(screen === 'table', () => setScreen('leaderboard'));

  const warning = saveFailed ? t('saveFailed') : corrupted ? t('corrupted') : null;

  function renderScreen() {
    if (screen === 'setup')
      return (
        <SetupScreen
          initialNames={api?.state.order.map((id) => api.state.players[id]).filter((p) => !p.removed).map((p) => p.name)}
          onResume={api ? () => setScreen('game') : undefined}
          onStart={(names, settings) => { startGame(names, settings); setScreen('game'); }}
        />
      );
    if (screen === 'history')
      return (
        <HistoryScreen games={pastGames(store)} months={store.prefs.retentionMonths}
          onMonths={(retentionMonths) => setPrefs({ retentionMonths })} onBack={() => setScreen('home')}
          onOpen={(id) => { setPastId(id); setScreen('past'); }} />
      );
    const past = screen === 'past' && pastGames(store).find((g) => g.id === pastId);
    if (past) return <PastGameScreen game={past} onBack={() => setScreen('history')} />;
    if (!api || screen === 'home')
      return (
        <HomeScreen
          onResume={api ? () => setScreen('game') : undefined}
          onNewGame={() => setScreen('setup')}
          onHistory={() => setScreen('history')}
        />
      );
    if (screen === 'leaderboard')
      return (
        <LeaderboardScreen api={api} theme={store.prefs.theme} onTheme={(theme) => setPrefs({ theme })}
          onBack={() => setScreen('game')} onTable={() => setScreen('table')} onNewGame={() => setScreen('setup')} />
      );
    if (screen === 'table') return <TableScreen api={api} onBack={() => setScreen('leaderboard')} />;
    return <GameScreen api={api} onHome={() => setScreen('home')} onLeaderboard={() => setScreen('leaderboard')} onNewGame={() => setScreen('setup')} />;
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
