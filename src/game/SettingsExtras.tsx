import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { deleteMyAccount, signOut } from '@/services/auth';
import { useAuth } from '@/state/authStore';
import { Button } from '@/ui/Button';
import { InfoRow, LinkRow, ListSection } from '@/ui/List';
import { Overlay } from '@/ui/Overlay';
import { useSignIn } from '@/ui/SignInButton';
import { useUi } from '@/ui/theme';
import { showToast } from '@/ui/toastStore';

import { PurchaseSettings } from './PurchaseSettings';

export function SettingsExtras() {
  const { t } = useTranslation();
  const ui = useUi();
  const { status, user } = useAuth();
  const { busy, signIn } = useSignIn();
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <>
      {status !== 'disabled' ? (
        <ListSection ui={ui} title={t('settings.account')}>
          {user ? (
            <InfoRow
              ui={ui}
              icon="person-circle"
              text={t('settings.signedInAs', { name: user.displayName ?? user.email ?? '' })}
            />
          ) : null}
          {user ? (
            <LinkRow
              ui={ui}
              icon="log-out"
              label={t('settings.signOut')}
              onPress={async () => {
                await signOut();
                showToast(t('auth.signedOut'));
              }}
            />
          ) : null}
          {user ? (
            <LinkRow
              ui={ui}
              icon="trash"
              tone="danger"
              label={t('settings.deleteAccount')}
              onPress={() => setConfirmDelete(true)}
            />
          ) : null}
          {!user ? (
            <LinkRow
              ui={ui}
              icon="logo-google"
              label={busy ? t('common.loading') : t('settings.signIn')}
              disabled={busy}
              onPress={() => void signIn()}
            />
          ) : null}
        </ListSection>
      ) : null}
      <PurchaseSettings />
      {confirmDelete ? (
        <Overlay
          title={t('settings.deleteTitle')}
          message={t('settings.deleteBody')}
          icon="trash"
          iconTone="danger"
          onBack={() => setConfirmDelete(false)}
        >
          <Button
            label={t('settings.deleteAction')}
            variant="destructive"
            onPress={async () => {
              setConfirmDelete(false);
              showToast(t((await deleteMyAccount()) ? 'settings.deleted' : 'auth.failed'));
            }}
          />
          <Button
            label={t('common.cancel')}
            variant="ghost"
            onPress={() => setConfirmDelete(false)}
          />
        </Overlay>
      ) : null}
    </>
  );
}
