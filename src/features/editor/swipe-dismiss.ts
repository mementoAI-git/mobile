/** Downward drag, in points, that closes the keyboard. */
export const SWIPE_DISMISS_DISTANCE = 30;

/** Message the editor WebView posts so React Native can close a native keyboard (the title's). */
export const SWIPE_DISMISS_MESSAGE = 'memento-dismiss-keyboard';

/**
 * Swipe down to close the keyboard, as in Notes and Messages. Injected into the
 * story editor's WebView: a mostly vertical downward drag of SWIPE_DISMISS_DISTANCE
 * blurs the editor (closing its keyboard) and tells React Native to close any native
 * keyboard too. Installs once per page.
 */
export const SWIPE_DISMISS_SCRIPT = `
(function () {
  if (window.__mementoSwipeDismiss) return;
  window.__mementoSwipeDismiss = true;
  var startX = 0, startY = 0, tracking = false;
  document.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { tracking = false; return; }
    startX = e.touches[0].clientX; startY = e.touches[0].clientY; tracking = true;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!tracking || e.touches.length !== 1) return;
    var dx = e.touches[0].clientX - startX, dy = e.touches[0].clientY - startY;
    if (dy < ${SWIPE_DISMISS_DISTANCE} || Math.abs(dx) > dy) return;
    tracking = false;
    var active = document.activeElement;
    if (active && active.blur) active.blur();
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: '${SWIPE_DISMISS_MESSAGE}' }));
    }
  }, { passive: true });
  document.addEventListener('touchend', function () { tracking = false; }, { passive: true });
})();
true;
`;
