jest.mock('expo-secure-store', () => jest.requireActual('../../test/secure-store-mock').secureStoreMock);

type SecureMock = typeof import('../../test/secure-store-mock').secureStoreMock;

function loadStore(os: 'ios' | 'web') {
  let store!: typeof import('@/lib/secure-store').tokenStore;
  let secure!: SecureMock;
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({ Platform: { OS: os } }));
    store = (require('@/lib/secure-store') as typeof import('@/lib/secure-store')).tokenStore;
    secure = require('expo-secure-store') as SecureMock;
  });
  return { store, secure };
}

describe('tokenStore', () => {
  it('uses SecureStore on native', async () => {
    const { store, secure } = loadStore('ios');
    await store.set('abc');
    expect(secure.setItemAsync).toHaveBeenCalledWith('bahai.auth.token', 'abc');
    await expect(store.get()).resolves.toBe('abc');
    await store.clear();
    expect(secure.deleteItemAsync).toHaveBeenCalled();
    await expect(store.get()).resolves.toBeNull();
  });

  it('keeps the token in memory only on web', async () => {
    const { store, secure } = loadStore('web');
    await store.set('abc');
    await expect(store.get()).resolves.toBe('abc');
    expect(secure.setItemAsync).not.toHaveBeenCalled();
    await store.clear();
    await expect(store.get()).resolves.toBeNull();
  });
});
