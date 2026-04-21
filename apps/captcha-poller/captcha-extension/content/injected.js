(() => {
  "use strict";
  var t = function (t, e, a) {
      if (a || 2 === arguments.length)
        for (var c, s = 0, o = e.length; s < o; s++)
          (!c && s in e) ||
            (c || (c = Array.prototype.slice.call(e, 0, s)), (c[s] = e[s]));
      return t.concat(c || Array.prototype.slice.call(e));
    },
    e = ["https://discord.com/"];
  new ((() => {
    function a() {
      (this.isActive = !1),
        (this.allEl = [document.body]),
        -1 !== e.findIndex((t) => location.href.match(t)) &&
          ((this.isActive = !0), this.startMouseMoveSimulate());
      var c = setInterval(() => {
        var e,
          s = Array.from(
            document.querySelectorAll("div[class^=layerContainer]"),
          ),
          o = document.getElementById("app-mount");
        s.length &&
          o &&
          ((e = this.allEl).push.apply(e, t(t([], s, !1), [o], !1)),
          clearInterval(c));
      }, 2e3);
    }
    return (
      (a.prototype.startMouseMoveSimulate = function () {
        this.timer && this.endMouseMoveSimulate(),
          this.isActive &&
            (this.timer = setInterval(() => {
              this.allEl.forEach((t) => {
                t.dispatchEvent(new MouseEvent("mousemove", { bubbles: !0 }));
              }),
                console.log("dispatchEvent", this.allEl);
            }, 3e3));
      }),
      (a.prototype.endMouseMoveSimulate = function () {
        clearInterval(this.timer);
      }),
      (a.prototype.dispatchEventToTargetEl = (t, e) => {
        var a = document.querySelector(t);
        a && a.dispatchEvent(new MouseEvent(e, { bubbles: !0 }));
      }),
      a
    );
  })())(),
    new (function () {
      (this.yesCaptchaObj = {
        hcaptchaStart: (t) => {
          window.postMessage({
            crx: "yesCaptcha",
            type: "jsControl",
            data: {
              captchaType: "hcaptcha",
              target: "checkbox",
              action: "startObserve",
            },
          }),
            window.postMessage({
              crx: "yesCaptcha",
              type: "jsControl",
              data: {
                captchaType: "hcaptcha",
                target: "sudoku",
                action: "startObserve",
              },
            }),
            window.addEventListener("message", (e) => {
              var a = e.data,
                c = a.crx;
              a.type,
                "yesCaptcha" === c &&
                  "isHcaptchaSuccessForJsControl" === a.type &&
                  "yesCaptcha" === a.crx &&
                  !0 === a.result &&
                  t();
            });
        },
        hcaptchaStop: () => {
          window.postMessage({
            crx: "yesCaptcha",
            type: "jsControl",
            data: {
              captchaType: "hcaptcha",
              target: "checkbox",
              action: "stopObserve",
            },
          }),
            window.postMessage({
              crx: "yesCaptcha",
              type: "jsControl",
              data: {
                captchaType: "hcaptcha",
                target: "sudoku",
                action: "stopObserve",
              },
            }),
            window.postMessage({
              crx: "yesCaptcha",
              type: "jsControl",
              data: {
                captchaType: "hcaptcha",
                target: "sudoku",
                action: "stop",
              },
            });
        },
        recaptchaStart: (t) => {
          window.postMessage({
            crx: "yesCaptcha",
            type: "jsControl",
            data: {
              captchaType: "recaptcha",
              target: "checkbox",
              action: "startObserve",
            },
          }),
            window.postMessage({
              crx: "yesCaptcha",
              type: "jsControl",
              data: {
                captchaType: "recaptcha",
                target: "sudoku",
                action: "startObserve",
              },
            }),
            window.addEventListener("message", (e) => {
              var a = e.data,
                c = a.crx;
              a.type,
                "yesCaptcha" === c &&
                  "isRecaptchaSuccessForJsControl" === a.type &&
                  "yesCaptcha" === a.crx &&
                  !0 === a.result &&
                  t();
            });
        },
        recaptchaStop: () => {
          window.postMessage({
            crx: "yesCaptcha",
            type: "jsControl",
            data: {
              captchaType: "recaptcha",
              target: "checkbox",
              action: "closeObserve",
            },
          }),
            window.postMessage({
              crx: "yesCaptcha",
              type: "jsControl",
              data: {
                captchaType: "recaptcha",
                target: "sudoku",
                action: "closeObserve",
              },
            });
        },
      }),
        window.addEventListener("message", (e) => {
          var a = e.data,
            c = a.crx,
            s = a.type;
          if (
            "yesCaptcha" === c &&
            "queryJsControlFlagAnswer" == s &&
            (null == a ? void 0 : a.result)
          ) {
            var o = null == a ? void 0 : a.result;
            null === window ||
              void 0 === window ||
              (window[o] = this.yesCaptchaObj);
          }
        }),
        window.postMessage({ crx: "yesCaptcha", type: "queryJsControlFlag" });
    })();
})();
