// CanvasKit-backed stand-in for the parts of react-native-skia that the
// renderer uses. Call `await ready()` before drawing.
const fs = require('node:fs');

const CanvasKitInit = require('canvaskit-wasm/bin/full/canvaskit.js');
const { JsiSkApi } = require('@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia');

const FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const state = { Skia: null, typeface: null };

const Skia = new Proxy(
  {},
  {
    get(_t, prop) {
      if (!state.Skia) throw new Error('skia-shim: call ready() first');
      return state.Skia[prop];
    },
  },
);

async function ready() {
  const CK = await CanvasKitInit();
  state.Skia = JsiSkApi(CK);
  if (fs.existsSync(FONT)) {
    state.typeface = state.Skia.Typeface.MakeFreeTypeFaceFromData(state.Skia.Data.fromBytes(fs.readFileSync(FONT)));
  }
  return state.Skia;
}

function createPicture(cb, rect) {
  const rec = state.Skia.PictureRecorder();
  const bounds = rect && 'x' in rect ? rect : state.Skia.XYWHRect(0, 0, rect ? rect.width : 4096, rect ? rect.height : 4096);
  const canvas = rec.beginRecording(bounds);
  cb(canvas);
  return rec.finishRecordingAsPicture();
}

function matchFont(style) {
  return state.Skia.Font(state.typeface, (style && style.fontSize) || 14);
}

module.exports = { Skia, ready, createPicture, matchFont };
