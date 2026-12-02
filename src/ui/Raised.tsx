/**
 * The chunky "game" surface: a face sitting on a darker lip. Pressing pushes
 * the face down onto the lip (a short Reanimated translate and squash on the
 * UI thread), releasing springs it back. Used by buttons, Home tiles and the
 * in-game booster buttons. Under reduced motion the face moves instantly.
 */
import { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useReducedMotionPref } from './theme';
import { LIP } from './tokens';

export interface RaisedProps extends Omit<PressableProps, 'style' | 'children'> {
  /** Face colour. */
  face: string;
  /** Lip colour (the "side" of the surface); omit for a flat surface. */
  lip?: string;
  radius: number;
  /** Lip height in dp. */
  depth?: number;
  /** Outer box (size, margins, flex). */
  style?: StyleProp<ViewStyle>;
  /** The face (padding, layout of the content). */
  faceStyle?: StyleProp<ViewStyle>;
  /** Extra style on the lip, e.g. a soft shadow. */
  lipStyle?: StyleProp<ViewStyle>;
  /** Pressed face colour for flat (lip-less) surfaces. */
  pressedFace?: string;
  children?: ReactNode;
}

const DOWN_MS = 60;
const UP_MS = 140;

export function Raised({
  face,
  lip,
  radius,
  depth = LIP,
  style,
  faceStyle,
  lipStyle,
  pressedFace,
  children,
  disabled,
  onPressIn,
  onPressOut,
  ...props
}: RaisedProps) {
  const reduced = useReducedMotionPref();
  const down = useSharedValue(0);
  const lipped = lip !== undefined && depth > 0;
  const travel = lipped ? depth : 0;
  const faceAnim = useAnimatedStyle(() => ({
    transform: [{ translateY: down.value * travel }, { scale: 1 - down.value * 0.015 }],
  }));
  return (
    <Pressable
      {...props}
      disabled={disabled}
      onPressIn={(e) => {
        down.value = withTiming(1, { duration: reduced ? 0 : DOWN_MS });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        down.value = withTiming(0, { duration: reduced ? 0 : UP_MS });
        onPressOut?.(e);
      }}
      style={[lipped && { paddingBottom: depth }, style]}
    >
      {({ pressed }) => (
        <>
          {lipped ? (
            <View
              pointerEvents="none"
              style={[
                styles.lip,
                { top: depth, backgroundColor: lip, borderRadius: radius },
                lipStyle,
              ]}
            />
          ) : null}
          <Animated.View
            style={[
              styles.face,
              {
                backgroundColor: pressed && pressedFace !== undefined ? pressedFace : face,
                borderRadius: radius,
              },
              faceStyle,
              faceAnim,
            ]}
          >
            {children}
          </Animated.View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  lip: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  // No flexGrow here: in a column with a non-stretch alignment Yoga would grow
  // the face to the parent's full height. Callers that need the face to fill
  // a stretched box pass `flexGrow: 1` in `faceStyle`.
  face: {},
});
