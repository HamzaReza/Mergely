import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Application from 'expo-application';

import { APP_VERSION, PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from '@/config/constants';
import { LANGUAGE_NAMES, SUPPORTED, applyLanguage } from '@/i18n';
import { SettingsExtras } from '@/game/SettingsExtras';
import { useGameStore } from '@/state/gameStore';
import { useProgress } from '@/state/progressStore';
import { useSettings, type QualitySetting, type ReducedMotionSetting } from '@/state/settingsStore';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Overlay } from '@/ui/Overlay';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { Segmented } from '@/ui/Segmented';
import { Toggle } from '@/ui/Toggle';
import { showToast } from '@/ui/toast';
import { colors, space, type } from '@/ui/tokens';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const s = useSettings();
  const [langOpen, setLangOpen] = useState(false);
  const [reset, setReset] = useState<0 | 1 | 2>(0);

  const setLanguage = (lang: string) => {
    s.set('language', lang);
    setLangOpen(false);
    if (applyLanguage(lang)) showToast(t('settings.restartForLanguage'));
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScreenHeader title={t('settings.title')} showCoins={false} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.group}>
          <Toggle label={t('settings.sound')} value={s.sound} onChange={(v) => s.set('sound', v)} />
          <Toggle
            label={t('settings.vibration')}
            value={s.vibration}
            onChange={(v) => s.set('vibration', v)}
          />
          <Toggle
            label={t('settings.notifications')}
            value={s.notifications}
            onChange={(v) => s.set('notifications', v)}
          />
          <Toggle
            label={t('settings.colorBlind')}
            value={s.colorBlind}
            onChange={(v) => s.set('colorBlind', v)}
          />
          <Segmented<ReducedMotionSetting>
            label={t('settings.reducedMotion')}
            value={s.reducedMotion}
            options={[
              { value: 'system', label: t('settings.motionSystem') },
              { value: 'on', label: t('settings.motionOn') },
              { value: 'off', label: t('settings.motionOff') },
            ]}
            onChange={(v) => s.set('reducedMotion', v)}
          />
          <Segmented<QualitySetting>
            label={t('settings.performance')}
            value={s.quality}
            options={[
              { value: 'auto', label: t('settings.perfAuto') },
              { value: 'high', label: t('settings.perfHigh') },
              { value: 'low', label: t('settings.perfLow') },
            ]}
            onChange={(v) => s.set('quality', v)}
          />
          <Button
            label={`${t('settings.language')}: ${s.language === 'system' ? t('settings.systemLanguage') : LANGUAGE_NAMES[s.language]}`}
            variant="ghost"
            onPress={() => setLangOpen(true)}
          />
        </Card>

        <SettingsExtras />

        <Card style={styles.group}>
          {PRIVACY_URL ? (
            <Button
              label={t('settings.privacy')}
              variant="ghost"
              onPress={() => Linking.openURL(PRIVACY_URL)}
            />
          ) : null}
          {TERMS_URL ? (
            <Button
              label={t('settings.terms')}
              variant="ghost"
              onPress={() => Linking.openURL(TERMS_URL)}
            />
          ) : null}
          {SUPPORT_EMAIL ? (
            <Button
              label={t('settings.support')}
              variant="ghost"
              onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Mergely`)}
            />
          ) : null}
          <Button label={t('settings.reset')} variant="ghost" onPress={() => setReset(1)} />
        </Card>
        <Text style={styles.version}>
          {t('settings.version', {
            version: APP_VERSION,
            build: Application.nativeBuildVersion ?? '-',
          })}
        </Text>
      </ScrollView>

      {langOpen ? (
        <Overlay title={t('settings.language')} onBack={() => setLangOpen(false)}>
          <ScrollView style={styles.langList}>
            <Button
              label={t('settings.systemLanguage')}
              variant={s.language === 'system' ? 'primary' : 'ghost'}
              onPress={() => setLanguage('system')}
            />
            {SUPPORTED.map((lang) => (
              <Button
                key={lang}
                label={LANGUAGE_NAMES[lang]}
                variant={s.language === lang ? 'primary' : 'ghost'}
                onPress={() => setLanguage(lang)}
              />
            ))}
          </ScrollView>
        </Overlay>
      ) : null}
      {reset === 1 ? (
        <Overlay title={t('settings.resetTitle')} onBack={() => setReset(0)}>
          <Text style={styles.body}>{t('settings.resetBody')}</Text>
          <Button label={t('settings.resetAction')} onPress={() => setReset(2)} />
          <Button label={t('common.cancel')} variant="secondary" onPress={() => setReset(0)} />
        </Overlay>
      ) : null}
      {reset === 2 ? (
        <Overlay title={t('settings.resetConfirmTitle')} onBack={() => setReset(0)}>
          <Text style={styles.body}>{t('settings.resetConfirmBody')}</Text>
          <Button
            label={t('settings.resetConfirmAction')}
            onPress={() => {
              useProgress.getState().resetProgress();
              useGameStore.getState().setSaved(null);
              setReset(0);
              showToast(t('settings.resetDone'));
            }}
          />
          <Button label={t('common.cancel')} variant="secondary" onPress={() => setReset(0)} />
        </Overlay>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  scroll: { padding: space.l, gap: space.m, paddingBottom: space.xxl },
  group: { gap: space.xs, paddingVertical: space.s },
  body: { ...type.body, color: colors.inkSoft, textAlign: 'center' },
  version: { ...type.small, color: colors.inkSoft, textAlign: 'center' },
  langList: { maxHeight: 420 },
});
