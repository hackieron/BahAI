import { forgotSchema, loginSchema, registerSchema, resetSchema, verifySchema } from '@/features/auth/schemas';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.error?.issues.map((i) => i.message) ?? [];

describe('auth schemas mirror the server rules', () => {
  it('register: name 1..80, email, password 8..72', () => {
    const ok = { name: 'Ada', email: ' Ada@Example.com ', password: 'secret123' };
    expect(registerSchema.safeParse(ok).success).toBe(true);
    expect(messages(registerSchema.safeParse({ ...ok, name: '   ' }))).toContain('Enter your name.');
    expect(registerSchema.safeParse({ ...ok, name: 'a'.repeat(81) }).success).toBe(false);
    expect(registerSchema.safeParse({ ...ok, name: 'a'.repeat(80) }).success).toBe(true);
    expect(messages(registerSchema.safeParse({ ...ok, email: 'nope' }))).toContain('Enter a valid email address.');
    expect(registerSchema.safeParse({ ...ok, email: `${'a'.repeat(250)}@x.com` }).success).toBe(false);
    expect(messages(registerSchema.safeParse({ ...ok, password: 'short' }))).toContain('Use at least 8 characters.');
    expect(registerSchema.safeParse({ ...ok, password: 'p'.repeat(73) }).success).toBe(false);
    expect(registerSchema.safeParse({ ...ok, password: 'p'.repeat(72) }).success).toBe(true);
  });

  it('login: any non-empty password up to 1000', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(messages(loginSchema.safeParse({ email: 'a@b.co', password: '' }))).toContain('Enter your password.');
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x'.repeat(1001) }).success).toBe(false);
  });

  it('verify and reset need exactly 6 digits', () => {
    expect(verifySchema.safeParse({ email: 'a@b.co', code: '123456', password: 'pw' }).success).toBe(true);
    expect(verifySchema.safeParse({ email: 'a@b.co', code: '123456' }).success).toBe(false);
    expect(verifySchema.safeParse({ email: 'a@b.co', code: '12345', password: 'pw' }).success).toBe(false);
    expect(verifySchema.safeParse({ email: 'a@b.co', code: '12345a', password: 'pw' }).success).toBe(false);
    expect(resetSchema.safeParse({ email: 'a@b.co', code: '123456', password: 'longenough' }).success).toBe(true);
    expect(resetSchema.safeParse({ email: 'a@b.co', code: '123456', password: 'short' }).success).toBe(false);
  });

  it('forgot needs an email', () => {
    expect(forgotSchema.safeParse({ email: '' }).success).toBe(false);
  });
});
