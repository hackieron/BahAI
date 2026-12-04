// Shared jest.mock factories for auth tests (imported inside jest.mock factories via requireActual).
export const routerMock = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: jest.fn(() => true),
};
export const searchParams: { current: Record<string, string> } = { current: {} };
