import { parseCode } from './room';

// Not a web address: the phone's own camera opens nothing, the scan happens in the app.
const PREFIX = 'CAP5000:';

export const qrPayload = (code: string) => PREFIX + code;
export const readPayload = (text: string) => (text.startsWith(PREFIX) ? parseCode(text.slice(PREFIX.length)) : null);
