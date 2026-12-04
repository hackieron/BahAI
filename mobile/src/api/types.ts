// Types mirror docs/api-contract.md, "Phase 1: Auth".

export type User = {
  id: string;
  name: string;
  email: string;
  email_verified: boolean;
  has_password: boolean;
  google_linked: boolean;
  avatar_url: string | null;
  timezone: string;
  created_at: string;
};

export type AuthToken = { token: string; user: User };

export type Accepted = { status: 'accepted' };

/** Error envelope: `{ message, code, errors }`. */
export type ErrorEnvelope = {
  message?: string;
  code?: string;
  errors?: Record<string, string[]>;
};
