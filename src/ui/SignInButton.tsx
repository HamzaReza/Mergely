import { useTranslation } from 'react-i18next';

import { track } from '@/services/analytics';
import { signInWithGoogle } from '@/services/auth';
import { useAuth } from '@/state/authStore';

import { Button, type ButtonSize } from './Button';
import { showToast } from './toastStore';

const MESSAGES = {
  ok: 'auth.signedIn',
  cancelled: 'auth.cancelled',
  noPlayServices: 'auth.noPlayServices',
  network: 'auth.network',
  failed: 'auth.failed',
  disabled: 'auth.disabled',
} as const;

/** Google sign-in with its toast and analytics, for buttons and list rows alike. */
export function useSignIn(): { busy: boolean; signIn: () => Promise<void> } {
  const { t } = useTranslation();
  const busy = useAuth((s) => s.busy);
  return {
    busy,
    signIn: async () => {
      const res = await signInWithGoogle();
      track('sign_in', { result: res });
      showToast(t(MESSAGES[res]));
    },
  };
}

export function SignInButton({
  variant = 'primary',
  size = 'lg',
}: {
  variant?: 'primary' | 'secondary';
  size?: ButtonSize;
}) {
  const { t } = useTranslation();
  const { busy, signIn } = useSignIn();
  return (
    <Button
      label={busy ? t('common.loading') : t('settings.signIn')}
      variant={variant}
      size={size}
      icon="logo-google"
      disabled={busy}
      onPress={() => void signIn()}
    />
  );
}
