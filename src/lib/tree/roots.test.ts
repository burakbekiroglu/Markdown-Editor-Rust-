import { describe, expect, it } from 'vitest';

import { parseStoredRoots, rootName, samePath, ROOTS_STORAGE_KEY } from './roots.svelte';

describe('rootName', () => {
  it('Windows ve POSIX ayırıcılarından son parçayı alır', () => {
    expect(rootName('C:\\mock\\notes')).toBe('notes');
    expect(rootName('/home/user/vault/')).toBe('vault');
  });

  it('kök yolun kendisini ad olarak döndürür', () => {
    expect(rootName('C:\\')).toBe('C:');
  });
});

describe('samePath', () => {
  it('büyük/küçük harf ve ayırıcı duyarsızdır', () => {
    expect(samePath('C:\\Mock\\Notes', 'c:/mock/notes')).toBe(true);
    expect(samePath('C:\\a', 'C:\\b')).toBe(false);
  });
});

describe('parseStoredRoots', () => {
  it('bozuk JSON ve dizi olmayan değerlerde boş liste döndürür', () => {
    expect(parseStoredRoots(null)).toEqual([]);
    expect(parseStoredRoots('')).toEqual([]);
    expect(parseStoredRoots('{')).toEqual([]);
    expect(parseStoredRoots('{"path":"C:/a"}')).toEqual([]);
  });

  it('geçerli kökleri adlandırır ve yinelenenleri eler', () => {
    const raw = JSON.stringify([
      { path: 'C:\\mock\\notes' },
      { path: 'c:/MOCK/notes' },
      { path: '/home/user/vault' },
      { path: 42 },
      null,
      { name: 'adsız' },
    ]);
    expect(parseStoredRoots(raw)).toEqual([
      { path: 'C:\\mock\\notes', name: 'notes' },
      { path: '/home/user/vault', name: 'vault' },
    ]);
  });
});

describe('ROOTS_STORAGE_KEY', () => {
  it('sürüm çakışmasını önlemek için ad alanlıdır', () => {
    expect(ROOTS_STORAGE_KEY).toBe('md-editor:roots');
  });
});
