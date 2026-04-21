(() => {
  "use strict";
  new ((() => {
    function t() {
      window.addEventListener("message", (n) => {
        var i = n.data,
          a = i.crx,
          e = i.type;
        "yesCaptcha" === a &&
          ("workStatusChange" == e &&
            (null == i ? void 0 : i.result) &&
            this.updateStatus(i.result),
          "initWorkStatus" == e &&
            (null == i ? void 0 : i.result) &&
            this.initConfig(null == i ? void 0 : i.result));
      });
    }
    return (
      (t.prototype.initConfig = function (t) {
        (this.flagName = t), (window[this.flagName] = "unknown");
      }),
      (t.prototype.updateStatus = function (t) {
        this.flagName && (window[this.flagName] = t);
      }),
      t
    );
  })())();
})();
