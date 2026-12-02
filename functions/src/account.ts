// deleteMyAccount: deletes only the caller's own data (request.auth.uid);
// there is deliberately no delete-by-email.

import { FnError } from './errors';

export interface AccountStore {
  deleteUserData(uid: string): Promise<void>;
  deleteLeaderboardEntries(uid: string): Promise<number>;
  deleteAuthUser(uid: string): Promise<void>;
}

export async function deleteMyAccount(
  store: AccountStore,
  uid: string | null | undefined,
): Promise<{ deleted: true }> {
  if (!uid) throw new FnError('unauthenticated', 'Sign in first.');
  await store.deleteLeaderboardEntries(uid);
  await store.deleteUserData(uid);
  await store.deleteAuthUser(uid);
  return { deleted: true };
}
