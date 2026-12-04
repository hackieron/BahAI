import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// The only place auth tokens are persisted. Never log values from here.
const TOKEN_KEY = 'bahai.auth.token';

// SecureStore does not exist on web, so the web build keeps the token in memory only
// (lost on reload, phase 1 decision 9). Native builds use SecureStore only.
let memoryToken: string | null = null;
const isWeb = Platform.OS === 'web';

export const tokenStore = {
  get: async (): Promise<string | null> => (isWeb ? memoryToken : SecureStore.getItemAsync(TOKEN_KEY)),
  set: async (token: string): Promise<void> => {
    if (isWeb) {
      memoryToken = token;
      return;
    }
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  },
  clear: async (): Promise<void> => {
    memoryToken = null;
    if (!isWeb) await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};
