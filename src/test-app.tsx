import { fireEvent, render, screen } from '@testing-library/react';
import { App } from './App';

/** Opens the app and, when a game is saved, goes past the home menu into it. */
export function renderApp() {
  render(<App />);
  const resume = screen.queryByRole('button', { name: /Reprendre la partie|Voir la partie terminée/ });
  if (resume) fireEvent.click(resume);
}
