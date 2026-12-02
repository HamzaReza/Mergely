import { create } from 'zustand';

export type AuthStatus = 'disabled' | 'loading' | 'guest' | 'signedIn';

export interface AuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  emailVerified: boolean;
}

interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  busy: boolean;
  set: (patch: Partial<Pick<AuthState, 'status' | 'user' | 'busy'>>) => void;
}

/** Not persisted: Firebase Auth keeps the session itself. */
export const useAuth = create<AuthState>((set) => ({
  status: 'loading',
  user: null,
  busy: false,
  set: (patch) => set(patch),
}));
