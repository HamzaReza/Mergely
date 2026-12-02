/** A failure the client should see, mapped to an HttpsError by index.ts. */
export type FnErrorCode =
  | 'unauthenticated'
  | 'invalid-argument'
  | 'failed-precondition'
  | 'resource-exhausted'
  | 'permission-denied'
  | 'not-found';

export class FnError extends Error {
  constructor(
    public readonly code: FnErrorCode,
    message: string,
  ) {
    super(message);
  }
}
