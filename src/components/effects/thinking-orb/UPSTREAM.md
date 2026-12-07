Native renderer sourced from Jakubantalik/Libraries.dev (MIT), commit bfcb86329da15235a5ee2dcdb6417c8a80f82bb1:
packages/thinking-orbs/ports/react-native/thinking-orbs-native/src

Uses the published thinking-orbs/engine for the original geometry and animation.
App theme is passed explicitly by TypingIndicator. See LICENSE for attribution.

Local adaptations:
- pause on inactive as well as background app states;
- frames are drawn by the app's own native view (modules/memento-effects) instead of
  react-native-skia, so the app does not ship Skia for this one effect. The geometry and
  the grey quantisation are unchanged.
