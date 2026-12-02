import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, StyleSheet } from 'react-native';
import * as Application from 'expo-application';

import { APP_VERSION, PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from '@/config/constants';
import { LANGUAGE_NAMES, SUPPORTED, applyLanguage } from '@/i18n';
import { SettingsExtras } from '@/game/SettingsExtras';
import { hapticTap } from '@/services/haptics';
import { useGameStore } from '@/state/gameStore';
import { useProgress } from '@/state/progressStore';
import { useSettings, type QualitySetting, type ReducedMotionSetting } from '@/state/settingsStore';
import { Button } from '@/ui/Button';
import { ChoiceRow, LinkRow, ListSection, ToggleRow } from '@/ui/List';
import { Overlay } from '@/ui/Overlay';
import { Screen } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { surfaceColors, useUi } from '@/ui/theme';
import { showToast } from '@/ui/toastStore';
import { radius, space, type } from '@/ui/tokens';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const ui = useUi();
  const s = useSettings();
  const [langOpen, setLangOpen] = useState(false);
  const [reset, setReset] = useState<0 | 1 | 2>(0);

  const setLanguage = (lang: string) => {
    s.set('language', lang);
    setLangOpen(false);
    if (applyLanguage(lang)) showToast(t('settings.restartForLanguage'));
  };
  const languageName =
    s.language === 'system' ? t('settings.systemLanguage') : LANGUAGE_NAMES[s.language];

  const languageOption = (value: string, label: string) => {
    const selected = s.language === value;
    return (
      <Pressable
        key={value}
        accessibilityRole="radio"
        accessibilityLabel={label}
        accessibilityState={{ checked: selected, selected }}
        onPress={() => {
          hapticTap();
          setLanguage(value);
        }}
        style={({ pressed }) => [
          styles.langRow,
          selected && { backgroundColor: ui.accentSoft },
          pressed && !selected && { backgroundColor: surfaceColors(ui).pressed },
        ]}
      >
        <Text
          style={[
            styles.langText,
            { color: selected ? ui.accentText : ui.text },
            selected && styles.langSelected,
          ]}
        >
          {label}
        </Text>
        {selected ? <Ionicons name="checkmark-circle" size={22} color={ui.accent} /> : null}
      </Pressable>
    );
  };

  return (
    <Screen
      title={t('settings.title')}
      showCoins={false}
      contentStyle={styles.content}
      overlay={
        <>
          {langOpen ? (
            <Sheet title={t('settings.language')} onClose={() => setLangOpen(false)}>
              <ScrollView style={styles.langList} contentContainerStyle={styles.langListContent}>
                {languageOption('system', t('settings.systemLanguage'))}
                {SUPPORTED.map((lang) => languageOption(lang, LANGUAGE_NAMES[lang]))}
              </ScrollView>
            </Sheet>
          ) : null}
          {reset === 1 ? (
            <Overlay
              title={t('settings.resetTitle')}
              message={t('settings.resetBody')}
              icon="refresh-circle"
              iconTone="danger"
              onBack={() => setReset(0)}
            >
              <Button
                label={t('settings.resetAction')}
                variant="destructive"
                onPress={() => setReset(2)}
              />
              <Button label={t('common.cancel')} variant="ghost" onPress={() => setReset(0)} />
            </Overlay>
          ) : null}
          {reset === 2 ? (
            <Overlay
              title={t('settings.resetConfirmTitle')}
              message={t('settings.resetConfirmBody')}
              icon="warning"
              iconTone="danger"
              onBack={() => setReset(0)}
            >
              <Button
                label={t('settings.resetConfirmAction')}
                variant="destructive"
                onPress={() => {
                  useProgress.getState().resetProgress();
                  useGameStore.getState().setSaved(null);
                  setReset(0);
                  showToast(t('settings.resetDone'));
                }}
              />
              <Button label={t('common.cancel')} variant="ghost" onPress={() => setReset(0)} />
            </Overlay>
          ) : null}
        </>
      }
    >
      <ListSection ui={ui} title={t('settings.sectionGeneral')}>
        <LinkRow
          ui={ui}
          icon="language"
          label={t('settings.language')}
          value={languageName}
          accessibilityLabel={`${t('settings.language')}: ${languageName}`}
          onPress={() => setLangOpen(true)}
        />
        <ToggleRow
          ui={ui}
          icon="notifications"
          label={t('settings.notifications')}
          value={s.notifications}
          onChange={(v) => s.set('notifications', v)}
        />
        <ChoiceRow<QualitySetting>
          ui={ui}
          icon="speedometer"
          label={t('settings.performance')}
          value={s.quality}
          options={[
            { value: 'auto', label: t('settings.perfAuto') },
            { value: 'high', label: t('settings.perfHigh') },
            { value: 'low', label: t('settings.perfLow') },
          ]}
          onChange={(v) => s.set('quality', v)}
        />
      </ListSection>

      <ListSection ui={ui} title={t('settings.sectionSound')}>
        <ToggleRow
          ui={ui}
          icon="volume-high"
          label={t('settings.sound')}
          value={s.sound}
          onChange={(v) => s.set('sound', v)}
        />
        <ToggleRow
          ui={ui}
          icon="phone-portrait"
          label={t('settings.vibration')}
          value={s.vibration}
          onChange={(v) => s.set('vibration', v)}
        />
      </ListSection>

      <ListSection ui={ui} title={t('settings.sectionAccessibility')}>
        <ToggleRow
          ui={ui}
          icon="eye"
          label={t('settings.colorBlind')}
          value={s.colorBlind}
          onChange={(v) => s.set('colorBlind', v)}
        />
        <ChoiceRow<ReducedMotionSetting>
          ui={ui}
          icon="pause-circle"
          label={t('settings.reducedMotion')}
          value={s.reducedMotion}
          options={[
            { value: 'system', label: t('settings.motionSystem') },
            { value: 'on', label: t('settings.motionOn') },
            { value: 'off', label: t('settings.motionOff') },
          ]}
          onChange={(v) => s.set('reducedMotion', v)}
        />
      </ListSection>

      <SettingsExtras />

      <ListSection ui={ui} title={t('settings.sectionAbout')}>
        {PRIVACY_URL ? (
          <LinkRow
            ui={ui}
            icon="shield-checkmark"
            label={t('settings.privacy')}
            external
            onPress={() => Linking.openURL(PRIVACY_URL)}
          />
        ) : null}
        {TERMS_URL ? (
          <LinkRow
            ui={ui}
            icon="document-text"
            label={t('settings.terms')}
            external
            onPress={() => Linking.openURL(TERMS_URL)}
          />
        ) : null}
        {SUPPORT_EMAIL ? (
          <LinkRow
            ui={ui}
            icon="mail"
            label={t('settings.support')}
            external
            onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Mergely`)}
          />
        ) : null}
      </ListSection>

      <ListSection ui={ui} title={t('settings.sectionDanger')}>
        <LinkRow
          ui={ui}
          icon="refresh-circle"
          tone="danger"
          label={t('settings.reset')}
          onPress={() => setReset(1)}
        />
      </ListSection>

      <Text style={[styles.version, { color: ui.textMuted }]}>
        {t('settings.version', {
          version: APP_VERSION,
          build: Application.nativeBuildVersion ?? '-',
        })}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.xl - 4 },
  version: { ...type.small, textAlign: 'center' },
  langList: { maxHeight: 420 },
  langListContent: { gap: 2 },
  langRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.l,
    borderRadius: radius.m,
  },
  langText: { ...type.body },
  langSelected: { fontWeight: '700' },
});
