/* Shares only local play/navigation signals with the same-origin game wrapper. */
(function () {
  'use strict';
  var origin = window.location.origin;
  var panel = document.getElementById('ww-three-unavailable');
  if (!panel) return;
  panel.querySelector('a').addEventListener('click', function (event) {
    if (window.parent === window) return;
    event.preventDefault();
    window.parent.postMessage({ type: 'ww:3d-alternative' }, origin);
  });
  window.WWThreeEntry = {
    unavailable: function (reason) {
      if (reason === 'load') {
        panel.querySelector('[data-reason]').textContent =
          'ゲームを よみこめなかったよ。あとで もういちど ためしてね。';
      }
      // Remove the unresponsive game controls from both touch and keyboard navigation.
      for (var node = panel; node.parentElement && node !== document.body; node = node.parentElement) {
        var siblings = node.parentElement.children;
        for (var i = 0; i < siblings.length; i++) {
          if (siblings[i] !== node) siblings[i].inert = true;
        }
      }
      panel.hidden = false;
      panel.focus();
    },
    started: function () {
      if (window.parent !== window) window.parent.postMessage({ type: 'ww:3d-started' }, origin);
    }
  };
})();
