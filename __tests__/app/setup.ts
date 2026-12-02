/* Native modules that have no JS implementation under Jest. */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-audio-api', () => ({
  AudioContext: jest.fn().mockImplementation(() => ({
    state: 'running',
    decodeAudioData: jest.fn().mockResolvedValue({}),
    createBufferSource: jest.fn(() => ({ connect: jest.fn(), start: jest.fn() })),
    createGain: jest.fn(() => ({ gain: { value: 1 }, connect: jest.fn() })),
    suspend: jest.fn().mockResolvedValue(undefined),
    resume: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
    destination: {},
  })),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined),
  selectionAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Warning: 'warning', Error: 'error', Success: 'success' },
}));
// Minimal Reanimated stand-in for component tests: animations resolve
// immediately and Animated components are plain views.
jest.mock('react-native-reanimated', () => {
  const RN = jest.requireActual('react-native');
  const anim = { duration: () => anim, delay: () => anim };
  const identity = (v: unknown) => v;
  return {
    __esModule: true,
    default: { View: RN.View, Text: RN.Text, ScrollView: RN.ScrollView },
    View: RN.View,
    Text: RN.Text,
    FadeIn: anim,
    FadeOut: anim,
    ZoomIn: anim,
    SlideInDown: anim,
    SlideOutDown: anim,
    useReducedMotion: () => false,
    useSharedValue: (v: unknown) => ({ value: v }),
    useDerivedValue: (fn: () => unknown) => ({ value: fn() }),
    useAnimatedStyle: (fn: () => unknown) => fn(),
    withTiming: identity,
    withSpring: identity,
    withSequence: (...v: unknown[]) => v[v.length - 1],
    withRepeat: identity,
    withDelay: (_: number, v: unknown) => v,
    cancelAnimation: () => undefined,
    Easing: { linear: identity, out: identity, inOut: identity, quad: identity },
  };
});
