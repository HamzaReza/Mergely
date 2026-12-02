import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/state/settingsStore';
import { Button } from '@/ui/Button';
import { Overlay } from '@/ui/Overlay';
import { Toggle } from '@/ui/Toggle';
import { colors, space, type } from '@/ui/tokens';

interface Props {
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}

export function PauseOverlay({ onResume, onRestart, onHome }: Props) {
  const { t } = useTranslation();
  const sound = useSettings((s) => s.sound);
  const vibration = useSettings((s) => s.vibration);
  const set = useSettings((s) => s.set);
  const [confirm, setConfirm] = useState(false);

  if (confirm) {
    return (
      <Overlay title={t('game.restartConfirmTitle')} onBack={() => setConfirm(false)}>
        <Text style={styles.body}>{t('game.restartConfirmBody')}</Text>
        <Button label={t('game.restartConfirmAction')} onPress={onRestart} />
        <Button
          label={t('game.keepPlaying')}
          variant="secondary"
          onPress={() => setConfirm(false)}
        />
      </Overlay>
    );
  }
  return (
    <Overlay title={t('game.paused')} onBack={onResume}>
      <Button label={t('common.resume')} onPress={onResume} />
      <Button label={t('common.restart')} variant="secondary" onPress={() => setConfirm(true)} />
      <Button label={t('common.home')} variant="secondary" onPress={onHome} />
      <View style={styles.toggles}>
        <Toggle label={t('game.sound')} value={sound} onChange={(v) => set('sound', v)} />
        <Toggle
          label={t('game.vibration')}
          value={vibration}
          onChange={(v) => set('vibration', v)}
        />
      </View>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  body: { ...type.body, color: colors.inkSoft, textAlign: 'center', marginBottom: space.s },
  toggles: {
    marginTop: space.s,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: space.s,
  },
});
