/**
 * The app's `Text`: React Native's `Text` with the app typefaces applied.
 * Every screen and component imports `Text` from here (lint forbids the
 * react-native one under app/, src/ui and src/game), so the font is set in
 * one place: the style's `fontWeight` picks the matching family of the face
 * (`font="display"` for Grandstander headings, DM Sans otherwise) while the
 * custom fonts are active, and the system font is kept otherwise (see
 * `fonts.ts`).
 *
 * A `Text` nested in another inherits the parent's family unless it sets its
 * own `fontWeight`, `font` (or family), as React Native's own nested text does.
 */
import {
  Children,
  createContext,
  forwardRef,
  useContext,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  Text as NativeText,
  StyleSheet,
  type TextProps as NativeProps,
  type TextStyle,
} from 'react-native';

import { useUiFontActive, withUiFont, type FontRole } from './fonts';

export interface TextProps extends NativeProps {
  /** `display` draws with the display face (headings, big numbers, buttons). */
  font?: FontRole;
}

const InsideText = createContext(false);

/** Strings and numbers only: nothing nested can read the context, so none is provided. */
const plainChildren = (children: ReactNode): boolean =>
  Children.toArray(children).every(
    (child) => typeof child === 'string' || typeof child === 'number',
  );

export const Text = forwardRef<ComponentRef<typeof NativeText>, TextProps>(
  ({ style, children, font, ...props }, ref) => {
    const active = useUiFontActive();
    const nested = useContext(InsideText);
    let resolved = style;
    if (active) {
      const flat = StyleSheet.flatten(style) as TextStyle | undefined;
      const inherits = nested && font === undefined && flat?.fontWeight === undefined;
      resolved = inherits ? style : withUiFont(flat, true, font ?? 'ui');
    }
    return (
      <NativeText ref={ref} {...props} style={resolved}>
        {nested || plainChildren(children) ? (
          children
        ) : (
          <InsideText.Provider value>{children}</InsideText.Provider>
        )}
      </NativeText>
    );
  },
);
Text.displayName = 'Text';
