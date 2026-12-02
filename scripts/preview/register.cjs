/* global __dirname */
// Preload for the Node preview scripts: maps '@shopify/react-native-skia' and
// 'react-native' to small shims backed by CanvasKit, so the app's real
// drawing code runs in Node.
const Module = require('node:module');
const path = require('node:path');

const map = {
  '@shopify/react-native-skia': path.join(__dirname, 'skia-shim.cjs'),
  'react-native': path.join(__dirname, 'rn-shim.cjs'),
};
const original = Module._resolveFilename;
Module._resolveFilename = function resolve(request, ...rest) {
  if (Object.prototype.hasOwnProperty.call(map, request)) return map[request];
  return original.call(this, request, ...rest);
};
