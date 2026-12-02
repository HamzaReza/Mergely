import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { track } from '@/services/analytics';
import {
  dismissPrompt,
  requestPermission,
  shouldOfferPrompt,
  useNotificationPermission,
} from '@/services/notifications';
import { useProgress } from '@/state/progressStore';
import { useSettings } from '@/state/settingsStore';
import { Button } from '@/ui/Button';
import { Overlay } from '@/ui/Overlay';

/** Soft prompt before the system permission dialog (never at launch). */
export function NotificationPrompt() {
  const { t } = useTranslation();
  const n = useProgress((s) => s.notifications);
  const gamesPlayed = useProgress((s) => s.gamesPlayed);
  const remindersOn = useSettings((s) => s.notifications);
  const permission = useNotificationPermission();
  const [closed, setClosed] = useState(false);
  if (closed || !remindersOn || !shouldOfferPrompt(n, gamesPlayed, permission)) return null;
  const later = () => {
    dismissPrompt();
    track('notification_prompt_result', { granted: false });
    setClosed(true);
  };
  return (
    <Overlay
      title={t('notifications.promptTitle')}
      message={t('notifications.promptBody')}
      icon="notifications"
      onBack={later}
    >
      <Button
        icon="alarm"
        label={t('notifications.promptAllow')}
        onPress={async () => {
          setClosed(true);
          track('notification_prompt_result', { granted: await requestPermission() });
        }}
      />
      <Button label={t('notifications.promptLater')} variant="ghost" onPress={later} />
    </Overlay>
  );
}
