// One-time render assets, built on the JS thread before the first interaction:
// the fruit sprite sheet and the cached static layers (background + jar).

import { Skia, createPicture, matchFont, type SkPicture } from '@shopify/react-native-skia';
import { Platform } from 'react-native';

import { JAR_H, JAR_W } from '@shared/sim';

import { buildFruitSheet } from './fruitArt';
import { JAR_RIM, type Layout } from './layout';
import type { SceneAssets } from './scene';
import { hueMatrix, type Theme } from './themes';

const sheetCache = new Map<string, ReturnType<typeof buildFruitSheet>>();

/** The sprite sheet for a theme (faces, hue shift), built once and cached. */
export function getFruitSheet(t: Pick<Theme, 'faces' | 'hueShift'>) {
  const key = `${t.faces ? 'faces' : 'plain'}:${t.hueShift}`;
  let sheet = sheetCache.get(key);
  if (!sheet) {
    sheet = buildFruitSheet(Skia, t.faces, t.hueShift !== 0 ? hueMatrix(t.hueShift) : null);
    sheetCache.set(key, sheet);
  }
  return sheet;
}

function buildBack(l: Layout, t: Theme): SkPicture {
  return createPicture((c) => {
    const bg = Skia.Paint();
    bg.setShader(
      Skia.Shader.MakeLinearGradient(
        Skia.Point(0, 0),
        Skia.Point(0, l.height),
        [Skia.Color(t.background[0]), Skia.Color(t.background[1])],
        null,
        0,
      ),
    );
    c.drawRect(Skia.XYWHRect(0, 0, l.width, l.height), bg);

    const rim = JAR_RIM * l.scale;
    const outer = Skia.RRectXY(
      Skia.XYWHRect(
        l.boardX - rim,
        l.boardY - rim * 0.5,
        JAR_W * l.scale + rim * 2,
        JAR_H * l.scale + rim * 1.5,
      ),
      rim * 2.4,
      rim * 2.4,
    );
    // Drop shadow under the jar.
    const shadow = Skia.Paint();
    shadow.setAntiAlias(true);
    shadow.setColor(Skia.Color(t.jarShadow));
    c.drawRRect(
      Skia.RRectXY(
        Skia.XYWHRect(
          l.boardX - rim + 4,
          l.boardY + 6,
          JAR_W * l.scale + rim * 2,
          JAR_H * l.scale + rim * 1.5,
        ),
        rim * 2.4,
        rim * 2.4,
      ),
      shadow,
    );
    // Glass body.
    const glass = Skia.Paint();
    glass.setAntiAlias(true);
    glass.setShader(
      Skia.Shader.MakeLinearGradient(
        Skia.Point(l.boardX, 0),
        Skia.Point(l.boardX + JAR_W * l.scale, 0),
        // Dark themes get a much fainter glass so the jar doesn't turn grey.
        t.dark
          ? [
              Skia.Color('rgba(255,255,255,0.14)'),
              Skia.Color(t.jarGlass),
              Skia.Color('rgba(255,255,255,0.1)'),
            ]
          : [
              Skia.Color('rgba(255,255,255,0.65)'),
              Skia.Color(t.jarGlass),
              Skia.Color('rgba(255,255,255,0.55)'),
            ],
        [0, 0.5, 1],
        0,
      ),
    );
    c.drawRRect(outer, glass);
    // Inner shadow along the bottom.
    const inner = Skia.Paint();
    inner.setAntiAlias(true);
    inner.setShader(
      Skia.Shader.MakeLinearGradient(
        Skia.Point(0, l.boardY + JAR_H * l.scale * 0.7),
        Skia.Point(0, l.boardY + JAR_H * l.scale),
        [Skia.Color('rgba(120,70,20,0)'), Skia.Color('rgba(120,70,20,0.12)')],
        null,
        0,
      ),
    );
    c.drawRRect(outer, inner);
  });
}

function buildFront(l: Layout, t: Theme): SkPicture {
  return createPicture((c) => {
    const rim = JAR_RIM * l.scale;
    const outer = Skia.RRectXY(
      Skia.XYWHRect(
        l.boardX - rim,
        l.boardY - rim * 0.5,
        JAR_W * l.scale + rim * 2,
        JAR_H * l.scale + rim * 1.5,
      ),
      rim * 2.4,
      rim * 2.4,
    );
    const stroke = Skia.Paint();
    stroke.setAntiAlias(true);
    stroke.setStyle(1);
    stroke.setStrokeWidth(rim);
    stroke.setColor(Skia.Color(t.jarRim));
    stroke.setAlphaf(0.9);
    c.drawRRect(outer, stroke);
    // Rounded lip at the top.
    const lip = Skia.Paint();
    lip.setAntiAlias(true);
    lip.setColor(Skia.Color(t.jarRim));
    c.drawRRect(
      Skia.RRectXY(
        Skia.XYWHRect(
          l.boardX - rim * 1.6,
          l.boardY - rim * 1.3,
          JAR_W * l.scale + rim * 3.2,
          rim * 1.4,
        ),
        rim * 0.7,
        rim * 0.7,
      ),
      lip,
    );
    // Glass gloss stripe on the left.
    const gloss = Skia.Paint();
    gloss.setAntiAlias(true);
    gloss.setColor(Skia.Color(t.dark ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.35)'));
    c.drawRRect(
      Skia.RRectXY(
        Skia.XYWHRect(l.boardX + rim * 0.6, l.boardY + rim * 2, rim * 0.9, JAR_H * l.scale * 0.55),
        rim * 0.45,
        rim * 0.45,
      ),
      gloss,
    );
  });
}

export function buildSceneAssets(l: Layout, t: Theme): SceneAssets {
  const font = matchFont({
    fontFamily: Platform.select({ android: 'sans-serif', default: 'System' }),
    fontSize: Math.round(Math.max(14, 20 * Math.min(l.scale, 1.4))),
    fontWeight: 'bold',
  });
  return {
    atlas: getFruitSheet(t),
    staticBack: buildBack(l, t),
    staticFront: buildFront(l, t),
    font,
    dangerColor: t.dangerLine,
    dangerFlashColor: t.dangerFlash,
    textColor: t.dark ? '#FFFFFF' : '#3B2A1A',
  };
}
