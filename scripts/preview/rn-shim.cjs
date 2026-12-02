module.exports = {
  Platform: { OS: 'android', select: (o) => (o.android !== undefined ? o.android : o.default) },
};
