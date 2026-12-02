import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useSettings } from '@/state/settingsStore';
import { Button } from '@/ui/Button';
import { ToggleRow } from '@/ui/List';
import { Overlay } from '@/ui/Overlay';
import { surfaceColors, useUi } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

interface Props {
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}

export function PauseOverlay({ onResume, onRestart, onHome }: Props) {
  const { t } = useTranslation();
  const ui = useUi();
  const sound = useSettings((s) => s.sound);
  const vibration = useSettings((s) => s.vibration);
  const set = useSettings((s) => s.set);
  const [confirm, setConfirm] = useState(false);

  if (confirm) {
    return (
      <Overlay
        title={t('game.restartConfirmTitle')}
        message={t('game.restartConfirmBody')}
        icon="refresh"
        iconTone="danger"
        onBack={() => setConfirm(false)}
      >
        {/* The action is "Restart", distinct from the "Start over?" title. */}
        <Button
          label={t('common.restart')}
          variant="destructive"
          icon="refresh"
          onPress={onRestart}
        />
        <Button label={t('game.keepPlaying')} variant="ghost" onPress={() => setConfirm(false)} />
      </Overlay>
    );
  }
  return (
    <Overlay title={t('game.paused')} icon="pause" onBack={onResume}>
      <Button label={t('common.resume')} icon="play" onPress={onResume} />
      <View style={styles.pair}>
        <Button
          label={t('common.home')}
          variant="secondary"
          size="md"
          icon="home"
          style={styles.half}
          onPress={onHome}
        />
        <Button
          label={t('common.restart')}
          variant="destructive"
          soft
          size="md"
          icon="refresh"
          style={styles.half}
          onPress={() => setConfirm(true)}
        />
      </View>
      <View
        style={[
          styles.toggles,
          { backgroundColor: ui.sunken, borderColor: surfaceColors(ui).hairline },
        ]}
      >
        <ToggleRow
          ui={ui}
          icon="volume-high"
          label={t('game.sound')}
          value={sound}
          onChange={(v) => set('sound', v)}
        />
        <View style={[styles.line, { backgroundColor: surfaceColors(ui).hairline }]} />
        <ToggleRow
          ui={ui}
          icon="phone-portrait"
          label={t('game.vibration')}
          value={vibration}
          onChange={(v) => set('vibration', v)}
        />
      </View>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.m },
  half: { flex: 1 },
  toggles: {
    marginTop: space.s,
    borderRadius: radius.m,
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: 'hidden',
  },
  line: { height: StyleSheet.hairlineWidth * 2, marginStart: space.l + 34 + space.m },
});
