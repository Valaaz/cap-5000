import { expect, it } from 'vitest';
import { transport } from './webkit';

const WORKAROUND = { experimentalForceLongPolling: true, useFetchStreams: false };
const ua = (platform: string, browser: string) => `Mozilla/5.0 (${platform}) AppleWebKit/605.1.15 (KHTML, like Gecko) ${browser}`;

it.each([
  ['Safari on iPhone', ua('iPhone; CPU iPhone OS 26_4 like Mac OS X', 'Version/26.4 Mobile/15E148 Safari/604.1')],
  ['the installed app on iPhone', ua('iPhone; CPU iPhone OS 26_4 like Mac OS X', 'Mobile/15E148')],
  ['Chrome on iPhone', ua('iPhone; CPU iPhone OS 26_4 like Mac OS X', 'CriOS/140.0 Mobile/15E148 Safari/604.1')],
  ['Safari on a Mac or an iPad', ua('Macintosh; Intel Mac OS X 10_15_7', 'Version/26.4 Safari/605.1.15')],
])('works around the buffering of %s', (_, agent) => {
  expect(transport(agent)).toEqual(WORKAROUND);
});

it.each([
  ['Chrome on Android', ua('Linux; Android 16', 'Chrome/140.0 Mobile Safari/537.36')],
  ['Chrome on a PC', ua('Windows NT 10.0; Win64; x64', 'Chrome/140.0 Safari/537.36')],
  ['Firefox', 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0'],
])('leaves %s as it is', (_, agent) => {
  expect(transport(agent)).toEqual({});
});
