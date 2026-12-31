import { useEffect, useState } from 'react';
import { qrPayload } from '../../data/qrPayload';
import { t } from '../../i18n';
import styles from './QrCode.module.css';

/** The room code as a QR code. The library is only loaded when one is shown. */
export function QrCode({ code }: { code: string }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    void import('qr').then(({ encodeQR }) =>
      setSrc(`data:image/svg+xml,${encodeURIComponent(encodeQR(qrPayload(code), 'svg'))}`));
  }, [code]);
  return src ? <img className={styles.code} src={src} alt={t('qrAlt')} /> : <div className={styles.code} />;
}
