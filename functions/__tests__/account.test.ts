import { deleteMyAccount } from '../src/account';
import { FnError } from '../src/errors';
import { accountStore } from './fakes';

describe('deleteMyAccount', () => {
  it('deletes only the caller (auth.uid): entries, data, then the auth user', async () => {
    const { store, calls } = accountStore();
    await deleteMyAccount(store, 'u1');
    expect(calls).toEqual(['entries:u1', 'data:u1', 'auth:u1']);
  });

  it('requires an authenticated caller', async () => {
    const { store, calls } = accountStore();
    await expect(deleteMyAccount(store, null)).rejects.toBeInstanceOf(FnError);
    expect(calls).toEqual([]);
  });
});
