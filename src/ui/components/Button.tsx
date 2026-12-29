import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

type Variant = 'primary' | 'warning' | 'danger' | 'neutral' | 'pill' | 'outline' | 'zombie';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant };

export function Button({ variant = 'neutral', className = '', ...props }: Props) {
  return <button type="button" className={`${styles.button} ${styles[variant]} ${className}`} {...props} />;
}
