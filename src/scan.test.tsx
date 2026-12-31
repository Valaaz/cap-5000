import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { memoryServer } from './data/memoryGateway';
import { ScanScreen } from './ui/screens/ScanScreen';

// jsdom has no camera: the library's browser half is replaced.
const camera = { readFrame: vi.fn(), stop: vi.fn() };
let frame: () => unknown;
vi.mock('qr/dom.js', () => ({
  rearCamera: vi.fn(async () => camera),
  QRCanvas: class {},
  frameLoop: (callback: () => unknown) => { frame = callback; return () => {}; },
}));
const { rearCamera } = await import('qr/dom.js');

const button = (name: string) => screen.getByRole('button', { name });
const tick = () => act(() => new Promise((done) => setTimeout(done, 0)));
const see = async (text: string | undefined) => {
  camera.readFrame.mockResolvedValue(text);
  await act(async () => { await frame(); });
};
const code = () => screen.getByRole('textbox', { name: 'Code de la partie' });

beforeEach(() => vi.clearAllMocks());

async function scanning() {
  const user = userEvent.setup();
  const view = render(<App gateway={memoryServer().phone('me')} />);
  await user.click(button('Rejoindre une partie'));
  await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Léa');
  await user.click(button('Scanner le QR code'));
  await tick();
  return { user, view };
}

describe('scanning the room code', () => {
  it('fills the code, keeps the name and stops the camera', async () => {
    await scanning();
    await see(undefined);
    await see('CAP5000:K7QM');
    expect(code()).toHaveValue('K7QM');
    expect(screen.getByRole('textbox', { name: 'Ton pseudo' })).toHaveValue('Léa');
    expect(camera.stop).toHaveBeenCalled();
  });

  it('says when the QR code is from something else', async () => {
    await scanning();
    await see('https://example.org');
    expect(screen.getByRole('status')).toHaveTextContent('Ce n’est pas un QR code Cap 5000');
  });

  it('offers to type the code when the camera is refused', async () => {
    vi.mocked(rearCamera).mockRejectedValueOnce(new Error('NotAllowedError'));
    const { user } = await scanning();
    expect(screen.getByRole('status')).toHaveTextContent('Appareil photo indisponible');
    await user.click(button('Saisir le code à la place'));
    expect(code()).toHaveValue('');
  });

  it('stops the camera that arrives after the screen was left', async () => {
    let give!: (value: typeof camera) => void;
    vi.mocked(rearCamera).mockReturnValueOnce(new Promise((done) => { give = done as typeof give; }) as never);
    const { user } = await scanning();
    await user.click(button('Saisir le code à la place'));
    await act(async () => give(camera));
    expect(camera.stop).toHaveBeenCalled();
  });

  // A camera that opens too late still attaches its stream to the element it was given.
  it('never lets an abandoned camera reach the preview on screen', async () => {
    const { container } = render(<StrictMode><ScanScreen onCode={() => {}} onCancel={() => {}} /></StrictMode>);
    await tick();
    const players = vi.mocked(rearCamera).mock.calls.map(([player]) => player);
    expect(players).toHaveLength(2);
    expect(players[0]).not.toBe(players[1]);
    expect(players[0].isConnected).toBe(false);
    expect(container.querySelector('video')).toBe(players[1]);
  });

  it('shows the host a QR code of the room', async () => {
    const user = userEvent.setup();
    render(<App gateway={memoryServer().phone('me')} />);
    await user.click(button('Partie partagée'));
    await user.type(screen.getByRole('textbox', { name: 'Ton pseudo' }), 'Tom');
    await user.click(button('Créer la partie'));
    const image = await screen.findByRole('img', { name: 'QR code de la partie' });
    expect(image.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
  });
});
