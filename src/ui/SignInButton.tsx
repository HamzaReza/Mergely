import { useTranslation } from 'react-i18next';

import { track } from '@/services/analytics';
import { signInWithGoogle } from '@/services/auth';
import { useAuth } from '@/state/authStore';

import { Button } from './Button';
import { showToast } from './toast';

const MESSAGES = {
  ok: 'auth.signedIn',
  cancelled: 'auth.cancelled',
  noPlayServices: 'auth.noPlayServices',
  network: 'auth.network',
  failed: 'auth.failed',
  disabled: 'auth.disabled',
} as const;

export function SignInButton({ variant = 'primary' }: { variant?: 'primary' | 'secondary' }) {
  const { t } = useTranslation();
  const busy = useAuth((s) => s.busy);
  return (
    <Button
      label={busy ? t('common.loading') : t('settings.signIn')}
      variant={variant}
      disabled={busy}
      onPress={async () => {
        const res = await signInWithGoogle();
        track('sign_in', { result: res });
        showToast(t(MESSAGES[res]));
      }}
    />
  );
}
