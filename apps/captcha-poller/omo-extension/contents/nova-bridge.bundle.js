(function () {
  if (window.__novaBridgeInit) return;
  window.__novaBridgeInit = true;

  var lastText = '';
  var lastToken = '';
  var verifiedSent = false;
  var failedSent = false;

  var RESTART_SELECTORS = [
    '[class*="restart-button"]',
    'a[aria-label="Start over with a different challenge" i]',
    'div[class*="tile-game-fail box screen"] button',
    'div[class*="match-game-fail box screen"] button',
    'div[class*="error box screen"] button',
    'button[id="wrong_children_button"]',
    'button[id="wrongTimeout_children_button"]',
    'button[data-theme="home.verifyButton"]',
    'button[id="home_children_button"]',
    'button[aria-describedby="descriptionVerify"]'
  ];

  function tryRestart() {
    var clicked = false;
    for (var i = 0; i < RESTART_SELECTORS.length; i++) {
      try {
        var els = document.querySelectorAll(RESTART_SELECTORS[i]);
        for (var j = 0; j < els.length; j++) {
          var el = els[j];
          try { el.click(); } catch (e) {}
          try {
            ['pointerdown', 'mousedown', 'mouseup', 'click'].forEach(
              function (t) {
                el.dispatchEvent(new MouseEvent(t, {
                  bubbles: true, cancelable: true, view: window
                }));
              });
          } catch (e) {}
          clicked = true;
        }
      } catch (e) {}
      if (clicked) break;
    }
    return clicked;
  }

  window.addEventListener('message', function (ev) {
    try {
      var d = (typeof ev.data === 'string') ? JSON.parse(ev.data) : ev.data;
      if (d && d.__nova_restart === true) {
        tryRestart();
        verifiedSent = false;
        failedSent = false;
        lastText = '';
        lastToken = '';
      }
    } catch (e) {}
  });

  function postUp(msg) {
    try { window.top.postMessage(msg, '*'); } catch (e) {}
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(msg, '*');
      }
    } catch (e) {}
    try { window.postMessage(msg, '*'); } catch (e) {}
  }

  function hasVictory() {
    try {
      if (document.querySelector('[class*="victory box screen"]')) return true;
      if (document.querySelector('#victoryScreen')) return true;
      if (document.querySelector('[id="victoryScreen"]')) return true;
    } catch (e) {}
    return false;
  }

  function hasFail() {
    try {
      if (document.querySelector('[class*="tile-game-fail box screen"]'))
        return true;
      if (document.querySelector('[class*="match-game-fail box screen"]'))
        return true;
    } catch (e) {}
    return false;
  }

  function readBanner() {
    try {
      var el = document.getElementById('captcha-message')
        || document.querySelector('.captcha-message');
      if (!el) return '';
      return (el.innerText || el.textContent || '').trim();
    } catch (e) { return ''; }
  }

  function captureFcToken() {
    try {
      var ins = document.querySelectorAll('input[name="fc-token"]');
      for (var i = 0; i < ins.length; i++) {
        var v = ins[i].value;
        if (v && v.length > 20) return v;
      }
    } catch (e) {}
    return '';
  }

  function scan() {
    var banner = readBanner();
    if (banner && banner !== lastText) {
      lastText = banner;
      postUp({ __nova_omo: true, text: banner });
    }

    var victory = hasVictory();
    var bannerLc = banner.toLowerCase();
    var bannerSolved = (bannerLc.indexOf('successfully solved') !== -1
      || bannerLc.indexOf('solved successfully') !== -1);

    if (victory || bannerSolved) {
      var tok = captureFcToken();
      if (tok && tok !== lastToken) {
        lastToken = tok;
        postUp({ captchaToken: tok });
      }
      if (!verifiedSent) {
        verifiedSent = true;
        postUp({
          __nova_omo: true,
          text: 'Successfully solved captcha (verification complete)'
        });
        postUp({
          eventId: 'challenge-completed',
          type: 'challenge-completed',
          payload: tok || ''
        });
      }
    }

    if (hasFail() && !failedSent) {
      failedSent = true;
      postUp({
        __nova_omo: true,
        text: 'Failed to solve captcha (game-fail screen)'
      });
    }
  }

  try { scan(); } catch (e) {}
  setInterval(scan, 250);

  try {
    var mo = new MutationObserver(function () {
      try { scan(); } catch (e) {}
    });
    var start = function () {
      if (document.body) {
        try {
          mo.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true
          });
        } catch (e) {}
      } else {
        setTimeout(start, 50);
      }
    };
    start();
  } catch (e) {}
})();
