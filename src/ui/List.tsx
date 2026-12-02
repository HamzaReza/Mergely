/**
 * Grouped lists (Settings, account and purchase options): a small uppercase
 * section label, a rounded raised card whose rows are split by inset
 * hairlines, and the rows that go in it. Every row has a tinted leading icon
 * tile, a title with an optional muted hint, and a trailing control.
 */
import { Ionicons } from '@expo/vector-icons';
import { Children, Fragment, type ReactNode } from 'react';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { play } from '@/services/audio';
import { hapticTap } from '@/services/haptics';

import type { IconName } from './Button';
import { SegmentedControl, type SegmentOption } from './SegmentedControl';
import { Switch } from './Switch';
import { Text } from './Text';
import { shadow, surfaceColors, type ThemeUi } from './theme';
import { TOUCH, alphas, radius, space, type, withAlpha } from './tokens';

/** Width of the leading icon tile; separators are inset past it. */
export const ICON_TILE = 34;
const ROW_PADDING = space.l;
const SEPARATOR_INSET = ROW_PADDING + ICON_TILE + space.m;

export function SectionTitle({ ui, title }: { ui: ThemeUi; title: string }) {
  return (
    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: ui.textMuted }]}>
      {title}
    </Text>
  );
}

interface ListSectionProps {
  ui: ThemeUi;
  title: string;
  /** Muted note under the card. */
  footer?: string;
  children: ReactNode;
}

/** A titled group of rows on one rounded card, split by inset hairlines. */
export function ListSection({ ui, title, footer, children }: ListSectionProps) {
  const rows = Children.toArray(children);
  if (rows.length === 0) return null;
  const line = surfaceColors(ui).hairline;
  return (
    <View style={styles.section}>
      <SectionTitle ui={ui} title={title} />
      <View
        style={[
          styles.sectionBody,
          { backgroundColor: ui.surface, borderColor: line },
          shadow(ui, 1),
        ]}
      >
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 ? <View style={[styles.separator, { backgroundColor: line }]} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer !== undefined ? (
        <Text style={[styles.sectionFooter, { color: ui.textMuted }]}>{footer}</Text>
      ) : null}
    </View>
  );
}

export type RowTone = 'default' | 'danger';

/** The tinted rounded tile at a row's start. */
export function RowIcon({
  ui,
  icon,
  tone = 'default',
}: {
  ui: ThemeUi;
  icon: IconName;
  tone?: RowTone;
}) {
  const color = tone === 'danger' ? ui.danger : ui.accentText;
  const base = tone === 'danger' ? ui.danger : ui.accent;
  return (
    <View style={[styles.iconTile, { backgroundColor: withAlpha(base, alphas.tint) }]}>
      <Ionicons name={icon} size={18} color={color} />
    </View>
  );
}

function RowTexts({
  ui,
  label,
  hint,
  tone,
}: {
  ui: ThemeUi;
  label: string;
  hint?: string;
  tone?: RowTone;
}) {
  return (
    <View style={styles.texts}>
      <Text style={[styles.label, { color: tone === 'danger' ? ui.danger : ui.text }]}>
        {label}
      </Text>
      {hint !== undefined ? (
        <Text style={[styles.hint, { color: ui.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

interface ToggleRowProps {
  ui: ThemeUi;
  icon?: IconName;
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** A whole-row switch. */
export function ToggleRow({ ui, icon, label, hint, value, onChange }: ToggleRowProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => {
        hapticTap();
        onChange(!value);
      }}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: surfaceColors(ui).pressed },
      ]}
    >
      {icon !== undefined ? <RowIcon ui={ui} icon={icon} /> : null}
      <RowTexts ui={ui} label={label} hint={hint} />
      <Switch ui={ui} value={value} />
    </Pressable>
  );
}

interface ChoiceRowProps<T extends string> {
  ui: ThemeUi;
  icon: IconName;
  label: string;
  hint?: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** A label with a compact segmented control under it. */
export function ChoiceRow<T extends string>({
  ui,
  icon,
  label,
  hint,
  options,
  value,
  onChange,
}: ChoiceRowProps<T>) {
  return (
    <View style={styles.choice}>
      <View style={styles.choiceHeader}>
        <RowIcon ui={ui} icon={icon} />
        <RowTexts ui={ui} label={label} hint={hint} />
      </View>
      <View style={styles.choiceControl}>
        <SegmentedControl
          ui={ui}
          label={label}
          options={options}
          value={value}
          onChange={onChange}
        />
      </View>
    </View>
  );
}

interface LinkRowProps {
  ui: ThemeUi;
  icon: IconName;
  label: string;
  /** Muted text at the row's end (for example the current language). */
  value?: string;
  hint?: string;
  accessibilityLabel?: string;
  /** Opens something outside the app (an external-link glyph instead of a chevron). */
  external?: boolean;
  disabled?: boolean;
  /** `danger` tints the icon and label for destructive actions. */
  tone?: RowTone;
  onPress: () => void;
}

/** A row that navigates, opens a dialog or a link. */
export function LinkRow({
  ui,
  icon,
  label,
  value,
  hint,
  accessibilityLabel,
  external,
  disabled = false,
  tone,
  onPress,
}: LinkRowProps) {
  return (
    <Pressable
      accessibilityRole={external === true ? 'link' : 'button'}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        play('tap');
        hapticTap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: surfaceColors(ui).pressed },
        disabled && styles.disabled,
      ]}
    >
      <RowIcon ui={ui} icon={icon} tone={tone} />
      <RowTexts ui={ui} label={label} hint={hint} tone={tone} />
      {value !== undefined ? (
        <Text style={[styles.value, { color: ui.textMuted }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      <Ionicons
        name={
          external === true
            ? 'open-outline'
            : I18nManager.isRTL
              ? 'chevron-back'
              : 'chevron-forward'
        }
        size={external === true ? 16 : 18}
        color={ui.textMuted}
      />
    </Pressable>
  );
}

/** Plain muted text inside a section (notes, "Signed in as …"). */
export function InfoRow({ ui, text, icon }: { ui: ThemeUi; text: string; icon?: IconName }) {
  return (
    <View style={styles.info}>
      {icon !== undefined ? <RowIcon ui={ui} icon={icon} /> : null}
      <Text style={[styles.infoText, { color: ui.textMuted }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.s },
  sectionTitle: { ...type.sectionLabel, paddingHorizontal: space.xs },
  sectionBody: {
    borderRadius: radius.l,
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: 'hidden',
  },
  sectionFooter: { ...type.rowHint, fontSize: 12, paddingHorizontal: space.xs },
  separator: { height: StyleSheet.hairlineWidth * 2, marginStart: SEPARATOR_INSET },
  row: {
    minHeight: TOUCH + space.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: ROW_PADDING,
    paddingVertical: space.m,
  },
  disabled: { opacity: 0.55 },
  iconTile: {
    width: ICON_TILE,
    height: ICON_TILE,
    borderRadius: radius.s,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: space.xxs, paddingEnd: space.xs },
  label: { ...type.rowTitle },
  hint: { ...type.rowHint },
  value: { maxWidth: '40%', fontSize: 14, fontWeight: '500' },
  choice: { paddingHorizontal: ROW_PADDING, paddingVertical: space.m, gap: space.m },
  choiceHeader: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  choiceControl: { paddingStart: ICON_TILE + space.m },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: ROW_PADDING,
    paddingVertical: space.m,
  },
  infoText: { flex: 1, ...type.rowHint, fontSize: 14 },
});
