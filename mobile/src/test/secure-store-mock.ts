/** In-memory stand-in for expo-secure-store, shared by auth tests. */
export const secureValues = new Map<string, string>();

export const secureStoreMock = {
  getItemAsync: jest.fn(async (key: string) => secureValues.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    secureValues.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    secureValues.delete(key);
  }),
};
