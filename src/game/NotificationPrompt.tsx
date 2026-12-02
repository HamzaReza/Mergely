import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { track } from '@/services/analytics';
import { dismissPrompt, requestPermission, shouldOfferPrompt } from '@/services/notifications';
import { useProgress } from '@/state/progressStore';
import { useSettings } from '@/state/settingsStore';
import { Button } from '@/ui/Button';
import { Overlay } from '@/ui/Overlay';
import { colors, type } from '@/ui/tokens';

/** Soft prompt before the system permission dialog (never at launch). */
export function NotificationPrompt() {
  const { t } = useTranslation();
  const n = useProgress((s) => s.notifications);
  const gamesPlayed = useProgress((s) => s.gamesPlayed);
  const remindersOn = useSettings((s) => s.notifications);
  const [closed, setClosed] = useState(false);
  if (closed || !remindersOn || !shouldOfferPrompt(n, gamesPlayed)) return null;
  const later = () => {
    dismissPrompt();
    track('notification_prompt_result', { granted: false });
    setClosed(true);
  };
  return (
    <Overlay title={t('notifications.promptTitle')} onBack={later}>
      <Text style={styles.body}>{t('notifications.promptBody')}</Text>
      <Button
        label={t('notifications.promptAllow')}
        onPress={async () => {
          setClosed(true);
          track('notification_prompt_result', { granted: await requestPermission() });
        }}
      />
      <Button label={t('notifications.promptLater')} variant="secondary" onPress={later} />
    </Overlay>
  );
}

const styles = StyleSheet.create({
  body: { ...type.body, color: colors.inkSoft, textAlign: 'center' },
});
