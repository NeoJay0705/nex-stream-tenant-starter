import { afterEach, describe, expect, it, vi } from 'vitest';
import { getViewerId } from './viewerId';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => vi.unstubAllGlobals());

describe('getViewerId', () => {
  it('keeps one UUID in localStorage', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    const id = getViewerId();
    expect(id).toMatch(UUID);
    expect(getViewerId()).toBe(id);
    expect(store.get('nex.viewer_id')).toBe(id);
  });

  it('stays stable for the page lifetime when localStorage throws', () => {
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    const id = getViewerId();
    expect(id).toMatch(UUID);
    expect(getViewerId()).toBe(id);
    expect(getViewerId()).toBe(id);
  });
});
