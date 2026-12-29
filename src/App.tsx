import '@fontsource/bungee';
import '@fontsource/lilita-one';
import './ui/theme/tokens.css';

import { useState } from 'react';
import { t } from './i18n';
import { useBackClose } from './state/useBackClose';
import { useGame } from './state/useGame';
import { useStore } from './state/useStore';
import { GameScreen } from './ui/screens/GameScreen';
import { SetupScreen } from './ui/screens/SetupScreen';
import { useTheme } from './ui/theme/useTheme';

type Screen = 'game' | 'setup' | 'leaderboard' | 'table';

export function App() {
  const { store, corrupted, saveFailed, startGame, updateGame } = useStore();
  const api = useGame(store.current, updateGame);
  const [screen, setScreen] = useState<Screen>('game');
  useTheme(store.prefs.theme);
  useBackClose(!!api && screen !== 'game', () => setScreen(screen === 'table' ? 'leaderboard' : 'game'));

  const warning = saveFailed ? t('saveFailed') : corrupted ? t('corrupted') : null;

  return (
    <>
      {warning && <p role="alert">{warning}</p>}
      {!api || screen === 'setup' ? (
        <SetupScreen
          initialNames={store.current?.players.map((p) => p.name)}
          onStart={(names, settings) => { startGame(names, settings); setScreen('game'); }}
        />
      ) : (
        <GameScreen api={api} onLeaderboard={() => setScreen('leaderboard')} onNewGame={() => setScreen('setup')} />
      )}
    </>
  );
}
