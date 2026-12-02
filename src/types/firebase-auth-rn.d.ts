// firebase/auth re-exports @firebase/auth, whose React Native build (chosen by
// Metro) exports getReactNativePersistence. The package's top-level "types"
// entry is the web build, so TypeScript needs this declaration.
import type { Persistence, ReactNativeAsyncStorage } from 'firebase/auth';

declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
