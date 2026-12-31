/**
 * Since Safari 26.4, WebKit holds the end of a Firestore message back until the next one: a phone
 * sees a change some 30 s late, or at the following write. Long polling without fetch streams
 * avoids it (https://github.com/firebase/firebase-js-sdk/issues/9789). Every browser on an iPhone
 * is WebKit.
 */
export const transport = (userAgent: string) =>
  /AppleWebKit/.test(userAgent) && !/Chrome|Chromium|Android/.test(userAgent)
    ? { experimentalForceLongPolling: true, useFetchStreams: false }
    : {};
