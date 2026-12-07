/**
 * Holds the password typed on the register form for the verify-email screen that follows it.
 * Memory only: a module variable, never route params, SecureStore, AsyncStorage, query cache or logs.
 * Cleared after a successful verify, on sign-out / session wipe, and when the verify screen closes.
 */
let held: { email: string; password: string } | null = null;

const key = (email: string) => email.trim().toLowerCase();

export const pendingPassword = {
  set(email: string, password: string): void {
    held = { email: key(email), password };
  },
  /** Returns the held password only when it was typed for this email. */
  get(email: string | undefined): string | null {
    if (!held || !email || held.email !== key(email)) return null;
    return held.password;
  },
  clear(): void {
    held = null;
  },
};
