import { Platform } from 'react-native';

type GoogleModule = typeof import('@react-native-google-signin/google-signin');

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

/** Native only, and only when a web client ID is configured. Otherwise the button is hidden. */
export function isGoogleAvailable(): boolean {
  return Platform.OS !== 'web' && Boolean(webClientId);
}

let configured = false;

function load(): GoogleModule {
  // Loaded lazily so the web bundle never touches the native module.
  const mod = require('@react-native-google-signin/google-signin') as GoogleModule;
  if (!configured) {
    mod.GoogleSignin.configure({ webClientId });
    configured = true;
  }
  return mod;
}

/** Opens the Google account picker. Returns the ID token, or null if the person cancelled. */
export async function getGoogleIdToken(): Promise<string | null> {
  const { GoogleSignin, statusCodes } = load();
  try {
    await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();
    if (response.type !== 'success') return null;
    if (!response.data.idToken) throw new Error('google_no_id_token');
    return response.data.idToken;
  } catch (error: unknown) {
    const code = (error as { code?: string } | null)?.code;
    if (code === statusCodes.SIGN_IN_CANCELLED || code === statusCodes.IN_PROGRESS) return null;
    throw error;
  }
}

/** Best effort: ends the on-device Google session. Never throws. */
export async function googleSignOut(): Promise<void> {
  if (!isGoogleAvailable()) return;
  try {
    await load().GoogleSignin.signOut();
  } catch {
    // Nothing to do: the app session is cleared regardless.
  }
}
