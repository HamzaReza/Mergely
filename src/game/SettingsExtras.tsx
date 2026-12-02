import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { deleteMyAccount, signOut } from '@/services/auth';
import { useAuth } from '@/state/authStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Overlay } from '@/ui/Overlay';
import { SignInButton } from '@/ui/SignInButton';
import { showToast } from '@/ui/toast';
import { colors, space, type } from '@/ui/tokens';

import { PurchaseSettings } from './PurchaseSettings';

export function SettingsExtras() {
  const { t } = useTranslation();
  const { status, user } = useAuth();
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <>
      {status !== 'disabled' ? (
        <Card style={styles.group}>
          <Text style={styles.title}>{t('settings.account')}</Text>
          {user ? (
            <>
              <Text style={styles.body}>
                {t('settings.signedInAs', { name: user.displayName ?? user.email ?? '' })}
              </Text>
              <Button
                label={t('settings.signOut')}
                variant="secondary"
                onPress={async () => {
                  await signOut();
                  showToast(t('auth.signedOut'));
                }}
              />
              <Button
                label={t('settings.deleteAccount')}
                variant="ghost"
                onPress={() => setConfirmDelete(true)}
              />
            </>
          ) : (
            <SignInButton variant="secondary" />
          )}
        </Card>
      ) : null}
      <PurchaseSettings />
      {confirmDelete ? (
        <Overlay title={t('settings.deleteTitle')} onBack={() => setConfirmDelete(false)}>
          <Text style={styles.body}>{t('settings.deleteBody')}</Text>
          <Button
            label={t('settings.deleteAction')}
            onPress={async () => {
              setConfirmDelete(false);
              showToast(t((await deleteMyAccount()) ? 'settings.deleted' : 'auth.failed'));
            }}
          />
          <Button
            label={t('common.cancel')}
            variant="secondary"
            onPress={() => setConfirmDelete(false)}
          />
        </Overlay>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.s },
  title: { ...type.heading, color: colors.ink },
  body: { ...type.body, color: colors.inkSoft },
});
