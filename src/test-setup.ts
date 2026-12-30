import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { tapGuard } from './ui/components/tapGuard';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

beforeEach(() => {
  tapGuard.ms = 0;
});
