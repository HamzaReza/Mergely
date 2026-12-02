/// <reference types="node" />
// Renders the fruit sprite sheet with CanvasKit (Skia for the web, shipped with
// react-native-skia) to a PNG, so the art can be reviewed without a phone.
//   yarn preview:fruits [out.png]
import { writeFileSync } from 'node:fs';

import type { Skia as SkiaApi } from '@shopify/react-native-skia';

import { buildFruitSheet } from '../src/render/fruitArt';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const CanvasKitInit = require('canvaskit-wasm/bin/full/canvaskit.js');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { JsiSkApi } = require('@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia');

async function main(): Promise<void> {
  const CanvasKit = await CanvasKitInit();
  const S = JsiSkApi(CanvasKit) as typeof SkiaApi;
  const sheet = buildFruitSheet(S, true);
  // Composite onto the Classic background so the shadows read correctly.
  const surface = S.Surface.Make(sheet.width(), sheet.height());
  if (!surface) throw new Error('no surface');
  const c = surface.getCanvas();
  c.clear(S.Color('#FFEFD8'));
  c.drawImage(sheet, 0, 0);
  const png = surface.makeImageSnapshot().encodeToBytes();
  const out = process.argv[2] ?? 'fruits-preview.png';
  writeFileSync(out, png);
  console.log(`wrote ${out} (${sheet.width()}x${sheet.height()})`);
}

void main();
