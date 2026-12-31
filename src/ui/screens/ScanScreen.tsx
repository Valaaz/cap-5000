import { useEffect, useRef, useState } from 'react';
import { readPayload } from '../../data/qrPayload';
import { t } from '../../i18n';
import { Button } from '../components/Button';
import { TopBar } from '../components/TopBar';
import styles from './ScanScreen.module.css';

type Props = { onCode: (code: string) => void; onCancel: () => void };

export function ScanScreen({ onCode, onCancel }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const found = useRef(onCode);
  found.current = onCode;

  useEffect(() => {
    let left = false;
    let stop = () => {};
    void (async () => {
      try {
        const { rearCamera, QRCanvas, frameLoop } = await import('qr/dom.js');
        const camera = await rearCamera(video.current!);
        if (left) return camera.stop();
        const canvas = new QRCanvas();
        const cancel = frameLoop(async () => {
          // A frame with nothing readable in it is not an error.
          const text = await camera.readFrame(canvas).catch(() => undefined);
          if (left || typeof text !== 'string') return;
          const code = readPayload(text);
          if (code) found.current(code);
          else setProblem(t('foreignQr'));
        });
        stop = () => {
          cancel();
          camera.stop();
        };
      } catch {
        if (!left) setProblem(t('noCamera'));
      }
    })();
    return () => {
      left = true;
      stop();
    };
  }, []);

  return (
    <main className={styles.screen}>
      <TopBar title={t('scan')}>
        <Button variant="pill" onClick={onCancel}>{t('back')}</Button>
      </TopBar>
      <video ref={video} className={styles.video} muted playsInline autoPlay />
      <p className={styles.message}>{t('aim')}</p>
      <div className={styles.footer}>
        {problem && <div role="status" className={styles.message}>{problem}</div>}
        <Button onClick={onCancel}>{t('typeInstead')}</Button>
      </div>
    </main>
  );
}
