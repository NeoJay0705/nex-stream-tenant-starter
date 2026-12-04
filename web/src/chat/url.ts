/** The API origin the chat service lives on. The app and the API share one origin (dev proxy). */
export function apiOrigin(): string {
  return window.location.origin;
}

/**
 * Socket URL from the `ws_url` path of a chat token: relative to the API origin, `http` → `ws`,
 * `https` → `wss`. The token is never part of the URL.
 */
export function socketUrl(wsUrl: string, origin: string): string {
  const url = new URL(wsUrl, origin);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return url.toString();
}
