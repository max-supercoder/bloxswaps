(() => {
  var e = {
      87473: (e, t) => {
        var n;
        !((r, o, i, a) => {
          "use strict";
          var s,
            c,
            u = {
              URL: r.URL || r.webkitURL || r.mozURL || r.msURL,
              getUserMedia:
                ((c =
                  i.getUserMedia ||
                  i.webkitGetUserMedia ||
                  i.mozGetUserMedia ||
                  i.msGetUserMedia),
                c ? c.bind(i) : c),
              requestAnimFrame:
                r.requestAnimationFrame ||
                r.webkitRequestAnimationFrame ||
                r.mozRequestAnimationFrame ||
                r.oRequestAnimationFrame ||
                r.msRequestAnimationFrame,
              requestTimeout: (e, t) => {
                if (((e = e || u.noop), (t = t || 0), !u.requestAnimFrame))
                  return setTimeout(e, t);
                var n = new Date().getTime(),
                  r = new Object(),
                  o = u.requestAnimFrame;
                return (
                  (r.value = o(function i() {
                    new Date().getTime() - n >= t ? e.call() : (r.value = o(i));
                  })),
                  r
                );
              },
              Blob:
                r.Blob ||
                r.BlobBuilder ||
                r.WebKitBlobBuilder ||
                r.MozBlobBuilder ||
                r.MSBlobBuilder,
              btoa:
                ((s =
                  r.btoa ||
                  ((e) => {
                    for (
                      var t = "",
                        n = 0,
                        r = e.length,
                        o =
                          "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=",
                        i = void 0,
                        a = void 0,
                        s = void 0,
                        c = void 0,
                        u = void 0,
                        l = void 0,
                        f = void 0;
                      n < r;
                    )
                      (c = (i = e.charCodeAt(n++)) >> 2),
                        (u = ((3 & i) << 4) | ((a = e.charCodeAt(n++)) >> 4)),
                        (l = ((15 & a) << 2) | ((s = e.charCodeAt(n++)) >> 6)),
                        (f = 63 & s),
                        isNaN(a) ? (l = f = 64) : isNaN(s) && (f = 64),
                        (t =
                          t +
                          o.charAt(c) +
                          o.charAt(u) +
                          o.charAt(l) +
                          o.charAt(f));
                    return t;
                  })),
                s ? s.bind(r) : u.noop),
              isObject: (e) =>
                e && "[object Object]" === Object.prototype.toString.call(e),
              isEmptyObject: (e) => u.isObject(e) && !Object.keys(e).length,
              isArray: (e) => e && Array.isArray(e),
              isFunction: (e) => e && "function" == typeof e,
              isElement: (e) => e && 1 === e.nodeType,
              isString: (e) =>
                "string" == typeof e ||
                "[object String]" === Object.prototype.toString.call(e),
              isSupported: {
                canvas: () => {
                  var e = o.createElement("canvas");
                  return e && e.getContext && e.getContext("2d");
                },
                webworkers: () => r.Worker,
                blob: () => u.Blob,
                Uint8Array: () => r.Uint8Array,
                Uint32Array: () => r.Uint32Array,
                videoCodecs: (() => {
                  var e = o.createElement("video"),
                    t = { mp4: !1, h264: !1, ogv: !1, ogg: !1, webm: !1 };
                  try {
                    e &&
                      e.canPlayType &&
                      ((t.mp4 =
                        "" !== e.canPlayType('video/mp4; codecs="mp4v.20.8"')),
                      (t.h264 =
                        "" !==
                        (e.canPlayType('video/mp4; codecs="avc1.42E01E"') ||
                          e.canPlayType(
                            'video/mp4; codecs="avc1.42E01E, mp4a.40.2"',
                          ))),
                      (t.ogv =
                        "" !== e.canPlayType('video/ogg; codecs="theora"')),
                      (t.ogg =
                        "" !== e.canPlayType('video/ogg; codecs="theora"')),
                      (t.webm =
                        -1 !==
                        e.canPlayType('video/webm; codecs="vp8, vorbis"')));
                  } catch (e) {}
                  return t;
                })(),
              },
              noop: () => {},
              each: (e, t) => {
                var n = void 0,
                  r = void 0;
                if (u.isArray(e))
                  for (n = -1, r = e.length; ++n < r && !1 !== t(n, e[n]); );
                else if (u.isObject(e))
                  for (n in e)
                    if (Object.hasOwn(e, n) && !1 === t(n, e[n])) break;
              },
              mergeOptions: (e, t) => {
                if (u.isObject(e) && u.isObject(t) && Object.keys) {
                  var n = {};
                  return (
                    u.each(e, (t, r) => {
                      n[t] = e[t];
                    }),
                    u.each(t, (r, o) => {
                      var i = t[r];
                      u.isObject(i) && e[r]
                        ? (n[r] = u.mergeOptions(e[r], i))
                        : (n[r] = i);
                    }),
                    n
                  );
                }
              },
              setCSSAttr: (e, t, n) => {
                u.isElement(e) &&
                  (u.isString(t) && u.isString(n)
                    ? (e.style[t] = n)
                    : u.isObject(t) &&
                      u.each(t, (t, n) => {
                        e.style[t] = n;
                      }));
              },
              removeElement: (e) => {
                u.isElement(e) && e.parentNode && e.parentNode.removeChild(e);
              },
              createWebWorker: (e) => {
                if (!u.isString(e)) return {};
                try {
                  var t = new u.Blob([e], { type: "text/javascript" }),
                    n = u.URL.createObjectURL(t);
                  return { objectUrl: n, worker: new Worker(n) };
                } catch (e) {
                  return "" + e;
                }
              },
              getExtension: (e) => e.substr(e.lastIndexOf(".") + 1, e.length),
              getFontSize: function () {
                var e =
                  arguments.length > 0 && arguments[0] !== a
                    ? arguments[0]
                    : {};
                if (!o.body || !1 === e.resizeFont) return e.fontSize;
                var t = e.text,
                  n = e.gifWidth,
                  r = parseInt(e.fontSize, 10),
                  i = parseInt(e.minFontSize, 10),
                  s = o.createElement("div"),
                  c = o.createElement("span");
                for (
                  s.setAttribute("width", n),
                    s.appendChild(c),
                    c.innerHTML = t,
                    c.style.fontSize = r + "px",
                    c.style.textIndent = "-9999px",
                    c.style.visibility = "hidden",
                    o.body.appendChild(c);
                  c.offsetWidth > n && r >= i;
                )
                  c.style.fontSize = --r + "px";
                return o.body.removeChild(c), r + "px";
              },
              webWorkerError: !1,
            },
            l = Object.freeze({ default: u }),
            f = {
              validate: (e) => {
                e = u.isObject(e) ? e : {};
                var t = {};
                return (
                  u.each(f.validators, (n, r) => {
                    var o = r.errorCode;
                    if (!e[o] && !r.condition) return ((t = r).error = !0), !1;
                  }),
                  delete t.condition,
                  t
                );
              },
              isValid: (e) => {
                var t = !0 !== f.validate(e).error;
                return t;
              },
              validators: [
                {
                  condition: u.isFunction(u.getUserMedia),
                  errorCode: "getUserMedia",
                  errorMsg:
                    "The getUserMedia API is not supported in your browser",
                },
                {
                  condition: u.isSupported.canvas(),
                  errorCode: "canvas",
                  errorMsg: "Canvas elements are not supported in your browser",
                },
                {
                  condition: u.isSupported.webworkers(),
                  errorCode: "webworkers",
                  errorMsg:
                    "The Web Workers API is not supported in your browser",
                },
                {
                  condition: u.isFunction(u.URL),
                  errorCode: "window.URL",
                  errorMsg:
                    "The window.URL API is not supported in your browser",
                },
                {
                  condition: u.isSupported.blob(),
                  errorCode: "window.Blob",
                  errorMsg:
                    "The window.Blob File API is not supported in your browser",
                },
                {
                  condition: u.isSupported.Uint8Array(),
                  errorCode: "window.Uint8Array",
                  errorMsg:
                    "The window.Uint8Array function constructor is not supported in your browser",
                },
                {
                  condition: u.isSupported.Uint32Array(),
                  errorCode: "window.Uint32Array",
                  errorMsg:
                    "The window.Uint32Array function constructor is not supported in your browser",
                },
              ],
              messages: {
                videoCodecs: {
                  errorCode: "videocodec",
                  errorMsg:
                    "The video codec you are trying to use is not supported in your browser",
                },
              },
            },
            d = Object.freeze({ default: f }),
            h = () => {},
            v = {
              sampleInterval: 10,
              numWorkers: 2,
              filter: "",
              gifWidth: 200,
              gifHeight: 200,
              interval: 0.1,
              numFrames: 10,
              frameDuration: 1,
              keepCameraOn: !1,
              images: [],
              video: null,
              webcamVideoElement: null,
              cameraStream: null,
              text: "",
              fontWeight: "normal",
              fontSize: "16px",
              minFontSize: "10px",
              resizeFont: !1,
              fontFamily: "sans-serif",
              fontColor: "#ffffff",
              textAlign: "center",
              textBaseline: "bottom",
              textXCoordinate: null,
              textYCoordinate: null,
              progressCallback: h,
              completeCallback: h,
              saveRenderingContexts: !1,
              savedRenderingContexts: [],
              crossOrigin: "Anonymous",
            },
            p = Object.freeze({ default: v });
          function g() {
            return f.isValid();
          }
          function m() {
            var e,
              t,
              n,
              r,
              o,
              i = 256,
              a = 499,
              s = 491,
              c = 487,
              u = 503,
              l = 3 * u,
              f = i - 1,
              d = 4,
              h = 100,
              v = 16,
              p = 1 << v,
              g = 10,
              m = 10,
              y = p >> m,
              b = p << (g - m),
              w = i >> 3,
              x = 6,
              k = 1 << x,
              S = w * k,
              C = 30,
              R = 10,
              T = 1 << R,
              O = 8,
              E = 1 << O,
              I = R + O,
              L = 1 << I,
              A = [],
              _ = [],
              F = [],
              j = [];
            function N(e, a, s) {
              var c, u;
              for (t = e, n = a, r = s, o = new Array(i), c = 0; c < i; c++)
                (o[c] = new Array(4)),
                  ((u = o[c])[0] = u[1] = u[2] = ((c << (d + 8)) / i) | 0),
                  (F[c] = (p / i) | 0),
                  (_[c] = 0);
            }
            function M() {
              for (var e = [], t = new Array(i), n = 0; n < i; n++)
                t[o[n][3]] = n;
              for (var r = 0, a = 0; a < i; a++) {
                var s = t[a];
                (e[r++] = o[s][0]), (e[r++] = o[s][1]), (e[r++] = o[s][2]);
              }
              return e;
            }
            function P() {
              var e, t, n, r, a, s, c, u;
              for (c = 0, u = 0, e = 0; e < i; e++) {
                for (n = e, r = (a = o[e])[1], t = e + 1; t < i; t++)
                  (s = o[t])[1] < r && ((n = t), (r = s[1]));
                if (
                  ((s = o[n]),
                  e != n &&
                    ((t = s[0]),
                    (s[0] = a[0]),
                    (a[0] = t),
                    (t = s[1]),
                    (s[1] = a[1]),
                    (a[1] = t),
                    (t = s[2]),
                    (s[2] = a[2]),
                    (a[2] = t),
                    (t = s[3]),
                    (s[3] = a[3]),
                    (a[3] = t)),
                  r != c)
                ) {
                  for (A[c] = (u + e) >> 1, t = c + 1; t < r; t++) A[t] = e;
                  (c = r), (u = e);
                }
              }
              for (A[c] = (u + f) >> 1, t = c + 1; t < 256; t++) A[t] = f;
            }
            function U() {
              var o, i, f, v, p, g, m, y, b, w, k, R, O, I;
              for (
                n < l && (r = 1),
                  e = 30 + (r - 1) / 3,
                  R = t,
                  O = 0,
                  I = n,
                  w = ((k = n / (3 * r)) / h) | 0,
                  y = T,
                  (m = (g = S) >> x) <= 1 && (m = 0),
                  o = 0;
                o < m;
                o++
              )
                j[o] = y * (((m * m - o * o) * E) / (m * m));
              for (
                b =
                  n < l
                    ? 3
                    : n % a != 0
                      ? 3 * a
                      : n % s != 0
                        ? 3 * s
                        : n % c != 0
                          ? 3 * c
                          : 3 * u,
                  o = 0;
                o < k;
              )
                if (
                  (D(
                    y,
                    (i = B(
                      (f = (255 & R[O + 0]) << d),
                      (v = (255 & R[O + 1]) << d),
                      (p = (255 & R[O + 2]) << d),
                    )),
                    f,
                    v,
                    p,
                  ),
                  0 !== m && V(m, i, f, v, p),
                  (O += b) >= I && (O -= n),
                  0 === w && (w = 1),
                  ++o % w == 0)
                )
                  for (
                    y -= y / e, (m = (g -= g / C) >> x) <= 1 && (m = 0), i = 0;
                    i < m;
                    i++
                  )
                    j[i] = y * (((m * m - i * i) * E) / (m * m));
            }
            function W(e, t, n) {
              var r, a, s, c, u, l, f;
              for (u = 1e3, f = -1, a = (r = A[t]) - 1; r < i || a >= 0; )
                r < i &&
                  ((s = (l = o[r])[1] - t) >= u
                    ? (r = i)
                    : (r++,
                      s < 0 && (s = -s),
                      (c = l[0] - e) < 0 && (c = -c),
                      (s += c) < u &&
                        ((c = l[2] - n) < 0 && (c = -c),
                        (s += c) < u && ((u = s), (f = l[3]))))),
                  a >= 0 &&
                    ((s = t - (l = o[a])[1]) >= u
                      ? (a = -1)
                      : (a--,
                        s < 0 && (s = -s),
                        (c = l[0] - e) < 0 && (c = -c),
                        (s += c) < u &&
                          ((c = l[2] - n) < 0 && (c = -c),
                          (s += c) < u && ((u = s), (f = l[3])))));
              return f;
            }
            function q() {
              return U(), H(), P(), M();
            }
            function H() {
              var e;
              for (e = 0; e < i; e++)
                (o[e][0] >>= d),
                  (o[e][1] >>= d),
                  (o[e][2] >>= d),
                  (o[e][3] = e);
            }
            function V(e, t, n, r, a) {
              var s, c, u, l, f, d, h;
              for (
                (u = t - e) < -1 && (u = -1),
                  (l = t + e) > i && (l = i),
                  s = t + 1,
                  c = t - 1,
                  d = 1;
                s < l || c > u;
              ) {
                if (((f = j[d++]), s < l)) {
                  h = o[s++];
                  try {
                    (h[0] -= ((f * (h[0] - n)) / L) | 0),
                      (h[1] -= ((f * (h[1] - r)) / L) | 0),
                      (h[2] -= ((f * (h[2] - a)) / L) | 0);
                  } catch (e) {}
                }
                if (c > u) {
                  h = o[c--];
                  try {
                    (h[0] -= ((f * (h[0] - n)) / L) | 0),
                      (h[1] -= ((f * (h[1] - r)) / L) | 0),
                      (h[2] -= ((f * (h[2] - a)) / L) | 0);
                  } catch (e) {}
                }
              }
            }
            function D(e, t, n, r, i) {
              var a = o[t],
                s = e / T;
              (a[0] -= (s * (a[0] - n)) | 0),
                (a[1] -= (s * (a[1] - r)) | 0),
                (a[2] -= (s * (a[2] - i)) | 0);
            }
            function B(e, t, n) {
              var r, a, s, c, u, l, f, h, p, w;
              for (p = h = ~(1 << 31), f = l = -1, r = 0; r < i; r++)
                (a = (w = o[r])[0] - e) < 0 && (a = -a),
                  (s = w[1] - t) < 0 && (s = -s),
                  (a += s),
                  (s = w[2] - n) < 0 && (s = -s),
                  (a += s) < h && ((h = a), (l = r)),
                  (c = a - (_[r] >> (v - d))) < p && ((p = c), (f = r)),
                  (u = F[r] >> m),
                  (F[r] -= u),
                  (_[r] += u << g);
              return (F[l] += y), (_[l] -= b), f;
            }
            N.apply(this, arguments);
            var G = {};
            return (G.map = W), (G.process = q), G;
          }
          function y() {
            try {
              this.onmessage = (t) => {
                var n,
                  r = t.data || {};
                r.gifshot && ((n = e.run(r)), postMessage(n));
              };
            } catch (e) {}
            var e = {
              dataToRGB: (e, t, n) => {
                for (var r = t * n * 4, o = 0, i = []; o < r; )
                  i.push(e[o++]), i.push(e[o++]), i.push(e[o++]), o++;
                return i;
              },
              componentizedPaletteToArray: (e) => {
                e = e || [];
                for (var t = [], n = 0; n < e.length; n += 3) {
                  var r = e[n],
                    o = e[n + 1],
                    i = e[n + 2];
                  t.push((r << 16) | (o << 8) | i);
                }
                return t;
              },
              processFrameWithQuantizer: function (e, t, n, r) {
                for (
                  var o = this.dataToRGB(e, t, n),
                    i = new m(o, o.length, r),
                    a = i.process(),
                    s = new Uint32Array(this.componentizedPaletteToArray(a)),
                    c = t * n,
                    u = new Uint8Array(c),
                    l = 0,
                    f = 0;
                  f < c;
                  f++
                ) {
                  var d = o[l++],
                    h = o[l++],
                    v = o[l++];
                  u[f] = i.map(d, h, v);
                }
                return { pixels: u, palette: s };
              },
              run: function (e) {
                var t = (e = e || {}),
                  n = t.height,
                  r = (t.palette, t.sampleInterval),
                  o = t.width,
                  i = e.data;
                return this.processFrameWithQuantizer(i, o, n, r);
              },
            };
            return e;
          }
          function b(e, t, n, r) {
            var o = 0,
              i = (r = r === a ? {} : r).loop === a ? null : r.loop,
              s = r.palette === a ? null : r.palette;
            if (t <= 0 || n <= 0 || t > 65535 || n > 65535)
              throw "Width/Height invalid.";
            (e[o++] = 71),
              (e[o++] = 73),
              (e[o++] = 70),
              (e[o++] = 56),
              (e[o++] = 57),
              (e[o++] = 97);
            if (
              ((e[o++] = 255 & t),
              (e[o++] = (t >> 8) & 255),
              (e[o++] = 255 & n),
              (e[o++] = (n >> 8) & 255),
              (e[o++] = 0 | (null !== s ? 128 : 0)),
              (e[o++] = 0),
              (e[o++] = 0),
              null !== i)
            ) {
              if (i < 0 || i > 65535) throw "Loop count invalid.";
              (e[o++] = 33),
                (e[o++] = 255),
                (e[o++] = 11),
                (e[o++] = 78),
                (e[o++] = 69),
                (e[o++] = 84),
                (e[o++] = 83),
                (e[o++] = 67),
                (e[o++] = 65),
                (e[o++] = 80),
                (e[o++] = 69),
                (e[o++] = 50),
                (e[o++] = 46),
                (e[o++] = 48),
                (e[o++] = 3),
                (e[o++] = 1),
                (e[o++] = 255 & i),
                (e[o++] = (i >> 8) & 255),
                (e[o++] = 0);
            }
            var c = !1;
            (this.addFrame = (t, n, r, i, u, l) => {
              if (
                (!0 === c && (--o, (c = !1)),
                (l = l === a ? {} : l),
                t < 0 || n < 0 || t > 65535 || n > 65535)
              )
                throw "x/y invalid.";
              if (r <= 0 || i <= 0 || r > 65535 || i > 65535)
                throw "Width/Height invalid.";
              if (u.length < r * i)
                throw "Not enough pixels for the frame size.";
              var f = !0,
                d = l.palette;
              if (
                ((d !== a && null !== d) || ((f = !1), (d = s)),
                d === a || null === d)
              )
                throw "Must supply either a local or global palette.";
              for (
                var h = ((e) => {
                    var t = e.length;
                    if (t < 2 || t > 256 || t & (t - 1))
                      throw "Invalid code/color length, must be power of 2 and 2 .. 256.";
                    return t;
                  })(d),
                  v = 0;
                (h >>= 1);
              )
                ++v;
              h = 1 << v;
              var p = l.delay === a ? 0 : l.delay,
                g = l.disposal === a ? 0 : l.disposal;
              if (g < 0 || g > 3) throw "Disposal out of range.";
              var m = !1,
                y = 0;
              if (
                l.transparent !== a &&
                null !== l.transparent &&
                ((m = !0), (y = l.transparent) < 0 || y >= h)
              )
                throw "Transparent color index.";
              if (
                ((0 !== g || m || 0 !== p) &&
                  ((e[o++] = 33),
                  (e[o++] = 249),
                  (e[o++] = 4),
                  (e[o++] = (g << 2) | (!0 === m ? 1 : 0)),
                  (e[o++] = 255 & p),
                  (e[o++] = (p >> 8) & 255),
                  (e[o++] = y),
                  (e[o++] = 0)),
                (e[o++] = 44),
                (e[o++] = 255 & t),
                (e[o++] = (t >> 8) & 255),
                (e[o++] = 255 & n),
                (e[o++] = (n >> 8) & 255),
                (e[o++] = 255 & r),
                (e[o++] = (r >> 8) & 255),
                (e[o++] = 255 & i),
                (e[o++] = (i >> 8) & 255),
                (e[o++] = !0 === f ? 128 | (v - 1) : 0),
                !0 === f)
              )
                for (var b = 0, w = d.length; b < w; ++b) {
                  var x = d[b];
                  (e[o++] = (x >> 16) & 255),
                    (e[o++] = (x >> 8) & 255),
                    (e[o++] = 255 & x);
                }
              o = ((e, t, n, r) => {
                e[t++] = n;
                var o = t++,
                  i = 1 << n,
                  s = i - 1,
                  c = i + 1,
                  u = c + 1,
                  l = n + 1,
                  f = 0,
                  d = 0;
                function h(n) {
                  for (; f >= n; )
                    (e[t++] = 255 & d),
                      (d >>= 8),
                      (f -= 8),
                      t === o + 256 && ((e[o] = 255), (o = t++));
                }
                function v(e) {
                  (d |= e << f), (f += l), h(8);
                }
                var p = r[0] & s,
                  g = {};
                v(i);
                for (var m = 1, y = r.length; m < y; ++m) {
                  var b = r[m] & s,
                    w = (p << 8) | b,
                    x = g[w];
                  if (x === a) {
                    for (d |= p << f, f += l; f >= 8; )
                      (e[t++] = 255 & d),
                        (d >>= 8),
                        (f -= 8),
                        t === o + 256 && ((e[o] = 255), (o = t++));
                    4096 === u
                      ? (v(i), (u = c + 1), (l = n + 1), (g = {}))
                      : (u >= 1 << l && ++l, (g[w] = u++)),
                      (p = b);
                  } else p = x;
                }
                v(p),
                  v(c),
                  h(1),
                  o + 1 === t ? (e[o] = 0) : ((e[o] = t - o - 1), (e[t++] = 0));
                return t;
              })(e, o, v < 2 ? 2 : v, u);
            }),
              (this.end = () => (!1 === c && ((e[o++] = 59), (c = !0)), o));
          }
          var w = () => {},
            x = function (e) {
              (this.canvas = null),
                (this.ctx = null),
                (this.repeat = 0),
                (this.frames = []),
                (this.numRenderedFrames = 0),
                (this.onRenderCompleteCallback = w),
                (this.onRenderProgressCallback = w),
                (this.workers = []),
                (this.availableWorkers = []),
                (this.generatingGIF = !1),
                (this.options = e),
                this.initializeWebWorkers(e);
            };
          function k(e, t) {
            e.getBase64GIF((e) => {
              t({ error: !1, errorCode: "", errorMsg: "", image: e });
            });
          }
          x.prototype = {
            workerMethods: y(),
            initializeWebWorkers: function (e) {
              var t,
                n = m.toString() + "(" + y.toString() + "());",
                r = void 0,
                i = void 0,
                a = void 0,
                s = -1,
                c = "";
              for (t = e.numWorkers; ++s < t; )
                (r = u.createWebWorker(n)),
                  u.isObject(r)
                    ? ((i = r.objectUrl),
                      (a = r.worker),
                      this.workers.push({ worker: a, objectUrl: i }),
                      this.availableWorkers.push(a))
                    : ((c = r), (u.webWorkerError = !!r));
              (this.workerError = c),
                (this.canvas = o.createElement("canvas")),
                (this.canvas.width = e.gifWidth),
                (this.canvas.height = e.gifHeight),
                (this.ctx = this.canvas.getContext("2d")),
                (this.frames = []);
            },
            getWorker: function () {
              return this.availableWorkers.pop();
            },
            freeWorker: function (e) {
              this.availableWorkers.push(e);
            },
            byteMap: (() => {
              for (var e = [], t = 0; t < 256; t++)
                e[t] = String.fromCharCode(t);
              return e;
            })(),
            bufferToString: function (e) {
              for (var t = e.length, n = "", r = -1; ++r < t; )
                n += this.byteMap[e[r]];
              return n;
            },
            onFrameFinished: function (e) {
              var n = this.frames,
                r = !!(this.options.images || []).length,
                o = n.every((e) => !e.beingProcessed && e.done);
              this.numRenderedFrames++,
                r && e(this.numRenderedFrames / n.length),
                this.onRenderProgressCallback(
                  (0.75 * this.numRenderedFrames) / n.length,
                ),
                o
                  ? this.generatingGIF ||
                    this.generateGIF(n, this.onRenderCompleteCallback)
                  : u.requestTimeout(() => {
                      this.processNextFrame();
                    }, 1);
            },
            processFrame: function (e) {
              var t = this,
                n = (this.options, this.options),
                r = n.progressCallback,
                o = n.sampleInterval,
                i = this.frames,
                s = void 0,
                c = void 0,
                u = function () {
                  var e =
                      arguments.length > 0 && arguments[0] !== a
                        ? arguments[0]
                        : {},
                    n = e.data;
                  delete s.data,
                    (s.pixels = Array.prototype.slice.call(n.pixels)),
                    (s.palette = Array.prototype.slice.call(n.palette)),
                    (s.done = !0),
                    (s.beingProcessed = !1),
                    t.freeWorker(c),
                    t.onFrameFinished(r);
                };
              (s = i[e]).beingProcessed || s.done
                ? this.onFrameFinished()
                : ((s.sampleInterval = o),
                  (s.beingProcessed = !0),
                  (s.gifshot = !0),
                  (c = this.getWorker())
                    ? ((c.onmessage = u), c.postMessage(s))
                    : u({ data: t.workerMethods.run(s) }));
            },
            startRendering: function (e) {
              this.onRenderCompleteCallback = e;
              for (
                var t = 0;
                t < this.options.numWorkers && t < this.frames.length;
                t++
              )
                this.processFrame(t);
            },
            processNextFrame: function () {
              for (var e = -1, t = 0; t < this.frames.length; t++) {
                var n = this.frames[t];
                if (!n.done && !n.beingProcessed) {
                  e = t;
                  break;
                }
              }
              e >= 0 && this.processFrame(e);
            },
            generateGIF: function (e, t) {
              var n = [],
                r = { loop: this.repeat },
                o = this.options,
                i = o.interval,
                a = o.frameDuration,
                s = !!o.images.length,
                c = o.gifHeight,
                l = o.gifWidth,
                f = new b(n, l, c, r),
                d = this.onRenderProgressCallback,
                h = s ? 100 * i : 0,
                v = void 0;
              (this.generatingGIF = !0),
                u.each(e, (t, n) => {
                  var r = n.palette;
                  d(0.75 + (0.25 * n.position * 1) / e.length);
                  for (var o = 0; o < a; o++)
                    f.addFrame(0, 0, l, c, n.pixels, { palette: r, delay: h });
                }),
                f.end(),
                d(1),
                (this.frames = []),
                (this.generatingGIF = !1),
                u.isFunction(t) &&
                  ((v = this.bufferToString(n)),
                  t("data:image/gif;base64," + u.btoa(v)));
            },
            setRepeat: function (e) {
              this.repeat = e;
            },
            addFrame: function (e, t) {
              t = u.isObject(t) ? t : {};
              var r = this.ctx,
                o = this.options,
                i = o.gifWidth,
                a = o.gifHeight,
                s = u.getFontSize(t),
                c = t,
                l = c.filter,
                f = c.fontColor,
                d = c.fontFamily,
                h = c.fontWeight,
                v = (c.gifHeight, c.gifWidth, c.text),
                p = c.textAlign,
                g = c.textBaseline,
                m = t.textXCoordinate
                  ? t.textXCoordinate
                  : "left" === p
                    ? 1
                    : "right" === p
                      ? i
                      : i / 2,
                y = t.textYCoordinate
                  ? t.textYCoordinate
                  : "top" === g
                    ? 1
                    : "center" === g
                      ? a / 2
                      : a,
                b = h + " " + s + " " + d,
                w = void 0;
              try {
                (r.filter = l),
                  r.drawImage(e, 0, 0, i, a),
                  v &&
                    ((r.font = b),
                    (r.fillStyle = f),
                    (r.textAlign = p),
                    (r.textBaseline = g),
                    r.fillText(v, m, y)),
                  (w = r.getImageData(0, 0, i, a)),
                  this.addFrameImageData(w);
              } catch (e) {
                return "" + e;
              }
            },
            addFrameImageData: function () {
              var e =
                  arguments.length > 0 && arguments[0] !== a
                    ? arguments[0]
                    : {},
                t = this.frames,
                n = e.data;
              this.frames.push({
                data: n,
                width: e.width,
                height: e.height,
                palette: null,
                dithering: null,
                done: !1,
                beingProcessed: !1,
                position: t.length,
              });
            },
            onRenderProgress: function (e) {
              this.onRenderProgressCallback = e;
            },
            isRendering: function () {
              return this.generatingGIF;
            },
            getBase64GIF: function (e) {
              this.startRendering((n) => {
                this.destroyWorkers(),
                  u.requestTimeout(() => {
                    e(n);
                  }, 0);
              });
            },
            destroyWorkers: function () {
              if (!this.workerError) {
                var e = this.workers;
                u.each(e, (e, t) => {
                  var n = t.worker,
                    r = t.objectUrl;
                  n.terminate(), u.URL.revokeObjectURL(r);
                });
              }
            },
          };
          var S = () => {},
            C = function () {
              var e =
                  arguments.length > 0 && arguments[0] !== a
                    ? arguments[0]
                    : {},
                t = arguments[1];
              t = u.isFunction(t) ? t : S;
              var n = o.createElement("canvas"),
                r = void 0,
                i = e.images,
                s = !!i.length,
                c = e.cameraStream,
                l = e.crop,
                f = e.filter,
                d = e.fontColor,
                h = e.fontFamily,
                v = e.fontWeight,
                p = e.keepCameraOn,
                g = (e.numWorkers, e.progressCallback),
                m = e.saveRenderingContexts,
                y = e.savedRenderingContexts,
                b = e.text,
                w = e.textAlign,
                k = e.textBaseline,
                C = e.videoElement,
                R = e.videoHeight,
                T = e.videoWidth,
                O = e.webcamVideoElement,
                E = Number(e.gifWidth),
                I = Number(e.gifHeight),
                L = Number(e.interval),
                A = (Number(e.sampleInterval), s ? 0 : 1e3 * L),
                _ = [],
                F = y.length ? y.length : e.numFrames,
                j = F,
                N = new x(e),
                M = u.getFontSize(e),
                P = e.textXCoordinate
                  ? e.textXCoordinate
                  : "left" === w
                    ? 1
                    : "right" === w
                      ? E
                      : E / 2,
                U = e.textYCoordinate
                  ? e.textYCoordinate
                  : "top" === k
                    ? 1
                    : "center" === k
                      ? I / 2
                      : I,
                W = v + " " + M + " " + h,
                q = l ? Math.floor(l.scaledWidth / 2) : 0,
                H = l ? T - l.scaledWidth : 0,
                V = l ? Math.floor(l.scaledHeight / 2) : 0,
                D = l ? R - l.scaledHeight : 0,
                B = function e() {
                  var n = j - 1;
                  function o() {
                    var o;
                    m && _.push(r.getImageData(0, 0, E, I)),
                      b &&
                        ((r.font = W),
                        (r.fillStyle = d),
                        (r.textAlign = w),
                        (r.textBaseline = k),
                        r.fillText(b, P, U)),
                      (o = r.getImageData(0, 0, E, I)),
                      N.addFrameImageData(o),
                      g((F - (j = n)) / F),
                      n > 0 && u.requestTimeout(e, A),
                      j ||
                        N.getBase64GIF((e) => {
                          t({
                            error: !1,
                            errorCode: "",
                            errorMsg: "",
                            image: e,
                            cameraStream: c,
                            videoElement: C,
                            webcamVideoElement: O,
                            savedRenderingContexts: _,
                            keepCameraOn: p,
                          });
                        });
                  }
                  y.length
                    ? (r.putImageData(y[F - j], 0, 0), o())
                    : (function e() {
                        try {
                          H > T && (H = T),
                            D > R && (D = R),
                            q < 0 && (q = 0),
                            V < 0 && (V = 0),
                            (r.filter = f),
                            r.drawImage(C, q, V, H, D, 0, 0, E, I),
                            o();
                        } catch (t) {
                          if ("NS_ERROR_NOT_AVAILABLE" !== t.name) throw t;
                          u.requestTimeout(e, 100);
                        }
                      })();
                };
              (F = F !== a ? F : 10),
                (L = L !== a ? L : 0.1),
                (n.width = E),
                (n.height = I),
                (r = n.getContext("2d")),
                (function e() {
                  y.length || 0 !== C.currentTime
                    ? B()
                    : u.requestTimeout(e, 100);
                })();
            },
            R = function () {
              var e =
                  arguments.length > 0 && arguments[0] !== a
                    ? arguments[0]
                    : {},
                t = e.videoWidth,
                n = e.videoHeight,
                r = e.gifWidth,
                o = e.gifHeight,
                i = { width: 0, height: 0, scaledWidth: 0, scaledHeight: 0 };
              return (
                t > n
                  ? ((i.width = Math.round(t * (o / n)) - r),
                    (i.scaledWidth = Math.round(i.width * (n / o))))
                  : ((i.height = Math.round(n * (r / t)) - o),
                    (i.scaledHeight = Math.round(i.height * (t / r)))),
                i
              );
            },
            T = {
              loadedData: !1,
              defaultVideoDimensions: { width: 640, height: 480 },
              findVideoSize: function e(t) {
                e.attempts = e.attempts || 0;
                var n = t.cameraStream,
                  r = t.completedCallback,
                  o = t.videoElement;
                o &&
                  (o.videoWidth > 0 && o.videoHeight > 0
                    ? (o.removeEventListener("loadeddata", T.findVideoSize),
                      r({
                        videoElement: o,
                        cameraStream: n,
                        videoWidth: o.videoWidth,
                        videoHeight: o.videoHeight,
                      }))
                    : e.attempts < 10
                      ? ((e.attempts += 1),
                        u.requestTimeout(() => {
                          T.findVideoSize(t);
                        }, 400))
                      : r({
                          videoElement: o,
                          cameraStream: n,
                          videoWidth: T.defaultVideoDimensions.width,
                          videoHeight: T.defaultVideoDimensions.height,
                        }));
              },
              onStreamingTimeout: (e) => {
                u.isFunction(e) &&
                  e({
                    error: !0,
                    errorCode: "getUserMedia",
                    errorMsg:
                      "There was an issue with the getUserMedia API - Timed out while trying to start streaming",
                    image: null,
                    cameraStream: {},
                  });
              },
              stream: (e) => {
                var t = u.isArray(e.existingVideo)
                    ? e.existingVideo[0]
                    : e.existingVideo,
                  n = e.cameraStream,
                  r = e.completedCallback,
                  o = e.streamedCallback,
                  i = e.videoElement;
                if ((u.isFunction(o) && o(), t)) {
                  if (u.isString(t))
                    (i.src = t),
                      (i.innerHTML =
                        '<source src="' +
                        t +
                        '" type="video/' +
                        u.getExtension(t) +
                        '" />');
                  else if (t instanceof Blob) {
                    try {
                      i.src = u.URL.createObjectURL(t);
                    } catch (e) {}
                    i.innerHTML =
                      '<source src="' + t + '" type="' + t.type + '" />';
                  }
                } else if (i.mozSrcObject) i.mozSrcObject = n;
                else if (u.URL)
                  try {
                    (i.srcObject = n), (i.src = u.URL.createObjectURL(n));
                  } catch (e) {
                    i.srcObject = n;
                  }
                i.play(),
                  u.requestTimeout(function e() {
                    (e.count = e.count || 0),
                      !0 === T.loadedData
                        ? (T.findVideoSize({
                            videoElement: i,
                            cameraStream: n,
                            completedCallback: r,
                          }),
                          (T.loadedData = !1))
                        : (e.count += 1) > 10
                          ? T.findVideoSize({
                              videoElement: i,
                              cameraStream: n,
                              completedCallback: r,
                            })
                          : e();
                  }, 0);
              },
              startStreaming: (e) => {
                var t = u.isFunction(e.error) ? e.error : u.noop,
                  n = u.isFunction(e.streamed) ? e.streamed : u.noop,
                  r = u.isFunction(e.completed) ? e.completed : u.noop,
                  i = e.crossOrigin,
                  a = e.existingVideo,
                  s = e.lastCameraStream,
                  c = e.options,
                  l = e.webcamVideoElement,
                  f = u.isElement(a) ? a : l || o.createElement("video");
                i && (f.crossOrigin = c.crossOrigin),
                  (f.autoplay = !0),
                  (f.loop = !0),
                  (f.muted = !0),
                  f.addEventListener("loadeddata", (e) => {
                    (T.loadedData = !0), c.offset && (f.currentTime = c.offset);
                  }),
                  a
                    ? T.stream({
                        videoElement: f,
                        existingVideo: a,
                        completedCallback: r,
                      })
                    : s
                      ? T.stream({
                          videoElement: f,
                          cameraStream: s,
                          streamedCallback: n,
                          completedCallback: r,
                        })
                      : u.getUserMedia(
                          { video: !0 },
                          (e) => {
                            T.stream({
                              videoElement: f,
                              cameraStream: e,
                              streamedCallback: n,
                              completedCallback: r,
                            });
                          },
                          t,
                        );
              },
              startVideoStreaming: function (e) {
                var t =
                    arguments.length > 1 && arguments[1] !== a
                      ? arguments[1]
                      : {},
                  n = t.timeout !== a ? t.timeout : 0,
                  r = t.callback,
                  o = t.webcamVideoElement,
                  i = void 0;
                n > 0 &&
                  (i = u.requestTimeout(() => {
                    T.onStreamingTimeout(r);
                  }, 1e4)),
                  T.startStreaming({
                    error: () => {
                      r({
                        error: !0,
                        errorCode: "getUserMedia",
                        errorMsg:
                          "There was an issue with the getUserMedia API - the user probably denied permission",
                        image: null,
                        cameraStream: {},
                      });
                    },
                    streamed: () => {
                      clearTimeout(i);
                    },
                    completed: function () {
                      var t =
                          arguments.length > 0 && arguments[0] !== a
                            ? arguments[0]
                            : {},
                        n = t.cameraStream,
                        r = t.videoElement,
                        o = t.videoHeight,
                        i = t.videoWidth;
                      e({
                        cameraStream: n,
                        videoElement: r,
                        videoHeight: o,
                        videoWidth: i,
                      });
                    },
                    lastCameraStream: t.lastCameraStream,
                    webcamVideoElement: o,
                    crossOrigin: t.crossOrigin,
                    options: t,
                  });
              },
              stopVideoStreaming: (e) => {
                var t = (e = u.isObject(e) ? e : {}),
                  n = t.keepCameraOn,
                  r = t.videoElement,
                  o = t.webcamVideoElement,
                  i = e.cameraStream || {},
                  a = (i.getTracks && i.getTracks()) || [],
                  s = !!a.length,
                  c = a[0];
                !n && s && u.isFunction(c.stop) && c.stop(),
                  u.isElement(r) &&
                    !o &&
                    (r.pause(),
                    u.isFunction(u.URL.revokeObjectURL) &&
                      !u.webWorkerError &&
                      r.src &&
                      u.URL.revokeObjectURL(r.src),
                    u.removeElement(r));
              },
            };
          function O(e) {
            (e = u.isObject(e) ? e : {}), T.stopVideoStreaming(e);
          }
          function E(e, t) {
            var n = e.options || {},
              r = n.images,
              i = n.video,
              a = Number(n.gifWidth),
              s = Number(n.gifHeight),
              c = (Number(n.numFrames), e.cameraStream),
              l = e.videoElement,
              f = e.videoWidth,
              d = e.videoHeight,
              h = R({
                videoWidth: f,
                videoHeight: d,
                gifHeight: s,
                gifWidth: a,
              }),
              v = t;
            (n.crop = h),
              (n.videoElement = l),
              (n.videoWidth = f),
              (n.videoHeight = d),
              (n.cameraStream = c),
              u.isElement(l) &&
                ((l.width = a + h.width),
                (l.height = s + h.height),
                n.webcamVideoElement ||
                  (u.setCSSAttr(l, { position: "fixed", opacity: "0" }),
                  o.body.appendChild(l)),
                l.play(),
                C(n, (e) => {
                  (r && r.length) || (i && i.length) || O(e), v(e);
                }));
          }
          function I(e, t) {
            if (
              ((t = u.isFunction(e) ? e : t),
              (e = u.isObject(e) ? e : {}),
              u.isFunction(t))
            ) {
              var n = u.mergeOptions(v, e) || {},
                r = e.cameraStream,
                i = n.images,
                s = i ? i.length : 0,
                c = n.video,
                l = n.webcamVideoElement;
              (n = u.mergeOptions(n, {
                gifWidth: Math.floor(n.gifWidth),
                gifHeight: Math.floor(n.gifHeight),
              })),
                s
                  ? (function () {
                      var e =
                          arguments.length > 0 && arguments[0] !== a
                            ? arguments[0]
                            : {},
                        t = e.callback,
                        n = e.images,
                        r = e.options,
                        i = e.imagesLength,
                        s = { getUserMedia: !0, "window.URL": !0 },
                        c = f.validate(s),
                        l = [],
                        d = 0,
                        h = void 0,
                        v = void 0;
                      if (c.error) return t(c);
                      function p() {
                        u.each(l, (e, t) => {
                          t &&
                            (t.text
                              ? v.addFrame(t.img, r, t.text)
                              : v.addFrame(t, r));
                        }),
                          k(v, t);
                      }
                      (v = new x(r)),
                        u.each(n, (e, n) => {
                          var a = n;
                          n.src && (a = a.src),
                            u.isElement(a)
                              ? (r.crossOrigin &&
                                  (a.crossOrigin = r.crossOrigin),
                                (l[e] = a),
                                (d += 1) === i && p())
                              : u.isString(a) &&
                                ((h = new Image()),
                                r.crossOrigin &&
                                  (h.crossOrigin = r.crossOrigin),
                                ((r) => {
                                  n.text && (r.text = n.text),
                                    (r.onerror = (e) => {
                                      var n = void 0;
                                      if (0 == --i)
                                        return (
                                          ((n = {}).error =
                                            "None of the requested images was capable of being retrieved"),
                                          t(n)
                                        );
                                    }),
                                    (r.onload = (t) => {
                                      n.text
                                        ? (l[e] = { img: r, text: r.text })
                                        : (l[e] = r),
                                        (d += 1) === i && p(),
                                        u.removeElement(r);
                                    }),
                                    (r.src = a);
                                })(h),
                                u.setCSSAttr(h, {
                                  position: "fixed",
                                  opacity: "0",
                                }),
                                o.body.appendChild(h));
                        });
                    })({ images: i, imagesLength: s, callback: t, options: n })
                  : c
                    ? (function () {
                        var e =
                            arguments.length > 0 && arguments[0] !== a
                              ? arguments[0]
                              : {},
                          t = e.callback,
                          n = e.existingVideo,
                          r = e.options,
                          o = { getUserMedia: !0, "window.URL": !0 },
                          i = f.validate(o),
                          s = void 0,
                          c = void 0;
                        if (i.error) return t(i);
                        if (u.isElement(n) && n.src) {
                          if (
                            ((c = n.src),
                            (s = u.getExtension(c)),
                            !u.isSupported.videoCodecs[s])
                          )
                            return t(f.messages.videoCodecs);
                        } else
                          u.isArray(n) &&
                            u.each(n, (e, t) => {
                              if (
                                ((s =
                                  t instanceof Blob
                                    ? t.type.substr(
                                        t.type.lastIndexOf("/") + 1,
                                        t.length,
                                      )
                                    : t.substr(
                                        t.lastIndexOf(".") + 1,
                                        t.length,
                                      )),
                                u.isSupported.videoCodecs[s])
                              )
                                return (n = t), !1;
                            });
                        T.startStreaming({
                          completed: (e) => {
                            (e.options = r || {}), E(e, t);
                          },
                          existingVideo: n,
                          crossOrigin: r.crossOrigin,
                          options: r,
                        });
                      })({ existingVideo: c, callback: t, options: n })
                    : (function () {
                        var e =
                            arguments.length > 0 && arguments[0] !== a
                              ? arguments[0]
                              : {},
                          t = e.callback,
                          n = e.lastCameraStream,
                          r = e.options,
                          o = e.webcamVideoElement;
                        if (!g()) return t(f.validate());
                        r.savedRenderingContexts.length
                          ? C(r, (e) => {
                              t(e);
                            })
                          : T.startVideoStreaming(
                              function () {
                                var e =
                                  arguments.length > 0 && arguments[0] !== a
                                    ? arguments[0]
                                    : {};
                                (e.options = r || {}), E(e, t);
                              },
                              {
                                lastCameraStream: n,
                                callback: t,
                                webcamVideoElement: o,
                                crossOrigin: r.crossOrigin,
                              },
                            );
                      })({
                        lastCameraStream: r,
                        callback: t,
                        webcamVideoElement: l,
                        options: n,
                      });
            }
          }
          var L = {
            utils: l,
            error: d,
            defaultOptions: p,
            createGIF: I,
            takeSnapShot: (e, t) => {
              if (
                ((t = u.isFunction(e) ? e : t),
                (e = u.isObject(e) ? e : {}),
                u.isFunction(t))
              ) {
                var n = u.mergeOptions(v, e);
                I(
                  u.mergeOptions(n, {
                    interval: 0.1,
                    numFrames: 1,
                    gifWidth: Math.floor(n.gifWidth),
                    gifHeight: Math.floor(n.gifHeight),
                  }),
                  t,
                );
              }
            },
            stopVideoStreaming: O,
            isSupported: () => f.isValid(),
            isWebCamGIFSupported: g,
            isExistingVideoGIFSupported: (e) => {
              var t = !1;
              if (u.isArray(e) && e.length) {
                if (
                  (u.each(e, (e, n) => {
                    u.isSupported.videoCodecs[n] && (t = !0);
                  }),
                  !t)
                )
                  return !1;
              } else if (
                u.isString(e) &&
                e.length &&
                !u.isSupported.videoCodecs[e]
              )
                return !1;
              return f.isValid({ getUserMedia: !0 });
            },
            isExistingImagesGIFSupported: () => f.isValid({ getUserMedia: !0 }),
            VERSION: "0.4.5",
          };
          (n = (() => L).apply(t, [])) === a || (e.exports = n);
        })(
          "undefined" != typeof window ? window : {},
          "undefined" != typeof document
            ? document
            : { createElement: () => {} },
          "undefined" != typeof window ? window.navigator : {},
        );
      },
      2493: (e, t, n) => {
        "use strict";
        t.getClickTime =
          t.waitforbackgroundWithTimeout =
          t.waitforbackground =
          t.waitFor =
          t.notneedcontinue =
          t.src2base64 =
          t.delay =
          t.message =
            void 0;
        var r = a(n(46593)),
          o = a(n(94942)),
          i = a(n(36803));
        function a(e) {
          return e && e.__esModule ? e : { default: e };
        }
        (t.post = u),
          (t.getconfig = f),
          (t.getParentUrl = () => {
            var e = null;
            if (parent !== window)
              try {
                e = window.top.location.href;
              } catch (t) {
                e = document.referrer;
              }
            return e;
          });
        var s,
          c = window.chrome;
        (t.message = (e) => {
          var t = e.text,
            n = void 0 === t ? "" : t,
            r = e.color,
            o = void 0 === r ? "red" : r,
            i = document.getElementById("mymessage");
          i
            ? (i.innerText = n)
            : ((i = document.createElement("div")),
              (i.id = "mymessage"),
              (i.style.position = "fixed"),
              (i.style.top = "0px"),
              (i.style.left = "0px"),
              (i.style.zIndex = "99999999"),
              (i.innerText = n),
              document.body.appendChild(i)),
            (i.className = "green" === o ? "fankui" : "fankui2"),
            (i.style.display = "block");
        }),
          (s = (0, i.default)(
            o.default.mark(function e() {
              var t, n, r, i, a;
              return o.default.wrap(
                (e) => {
                  for (;;)
                    switch ((e.prev = e.next)) {
                      case 0:
                        return (e.next = 2), f();
                      case 2:
                        return (
                          (t = e.sent), (n = t.times), (e.next = 6), l(10 * n)
                        );
                      case 6:
                        (r = null),
                          (i = [
                            {
                              title: "imageclassification",
                              url_keyword: "recaptcha",
                              div: "#recaptcha-anchor-label",
                              imagediv: "#recaptcha-token",
                            },
                            {
                              title: "hcaptcha",
                              url_keyword: "hcaptcha.com",
                              div: "#anchor-state",
                              imagediv: ".challenge-container",
                            },
                            {
                              title: "hcaptcha",
                              url_keyword:
                                "hcaptcha-assets.ecosec.on.epicgames.com",
                              div: "#anchor-state",
                              imagediv: ".challenge-container",
                            },
                            {
                              title: "rainbow",
                              url_keyword: "queue-it.net",
                              div: "#enqueue-error > a:nth-child(3) > div > strong",
                            },
                            {
                              title: "imagetotext",
                              url_keyword: "queue",
                              div: "#lbHeaderP",
                            },
                          ]),
                          (a = 0);
                      case 9:
                        if (!(a < i.length)) {
                          e.next = 16;
                          break;
                        }
                        if (
                          !(
                            window.location.href.indexOf(i[a].url_keyword) >
                              -1 &&
                            (document.querySelector(i[a].div) ||
                              (i[a].imagediv &&
                                document.querySelector(i[a].imagediv)))
                          )
                        ) {
                          e.next = 13;
                          break;
                        }
                        return (r = i[a]), e.abrupt("break", 16);
                      case 13:
                        a++, (e.next = 9);
                        break;
                      case 16:
                        return e.abrupt("return", r);
                      case 17:
                      case "end":
                        return e.stop();
                    }
                },
                e,
                void 0,
              );
            }),
          ));
        function u(e, t) {
          var n =
              arguments.length > 2 && void 0 !== arguments[2]
                ? arguments[2]
                : 0,
            o =
              arguments.length > 3 && void 0 !== arguments[3]
                ? arguments[3]
                : 1;
          return new r.default((r, i) => {
            c.runtime.sendMessage(
              { action: "post", url: e, data: t, delay: n, tries: o },
              (e) => {
                "fail" === e && i("fail"), r(e);
              },
            );
          });
        }
        var l = (t.delay = (e) =>
          new r.default((t) => {
            setTimeout(t, e);
          }));
        function f() {
          return new r.default((e, t) => {
            c.runtime.sendMessage({ action: "getconfig" }, (t) => {
              (t.times = t.times || 100), e(t);
            });
          });
        }
        t.src2base64 = function (e) {
          var t =
              arguments.length > 1 && void 0 !== arguments[1]
                ? arguments[1]
                : 128,
            n =
              arguments.length > 2 && void 0 !== arguments[2]
                ? arguments[2]
                : 128;
          return new r.default((r, o) => {
            e || r(null);
            var i = new Image();
            i.setAttribute("crossOrigin", "Anonymous"),
              (i.src = e),
              (i.width = t),
              (i.height = n);
            var a = document.createElement("canvas"),
              s = a.getContext("2d");
            (a.width = i.width),
              (a.height = i.height),
              (i.onload = () => {
                s.drawImage(i, 0, 0, t, n);
                var e = a.toDataURL().replace("data:image/png;base64,", "");
                r(e);
              });
          });
        };
        (t.notneedcontinue = (e) =>
          e &&
          "ERROR_REQUIRED_FIELDS\n  ERROR_KEY_DOES_NOT_EXIST\n  ERROR_ZERO_BALANCE\n  ERROR_ZERO_CAPTCHA_FILESIZE\n  ERROR_DOMAIN_NOT_ALLOWED\n  ERROR_TOO_BIG_CAPTCHA_FILESIZE\n  ERROR_ILLEGAL_IMAGE\n  ERROR_IP_BANNED\n  ERROR_IP_BLOCKED_5MIN\n  ERROR_CLIENTKEY_UNAUTHORIZED".includes(
            e,
          )),
          (t.waitFor = function (e) {
            var t =
              arguments.length > 1 && void 0 !== arguments[1]
                ? arguments[1]
                : 10;
            return new r.default((n, r) => {
              var o = setInterval(() => {
                document.querySelector(e) && (clearInterval(o), n(!0));
              }, 100);
              setTimeout(() => {
                clearInterval(o), n(!0);
              }, 1e3 * t);
            });
          }),
          (t.waitforbackground = (e) =>
            new r.default((t, n) => {
              var r = setInterval(() => {
                e.style && e.style.background && (clearInterval(r), t(!0));
              }, 100);
            })),
          (t.waitforbackgroundWithTimeout = (e) =>
            new r.default((t, n) => {
              var r = setInterval(() => {
                  e.style.background && (clearInterval(r), t(!0));
                }, 100),
                o = setTimeout(() => {
                  clearInterval(r), clearTimeout(o), t(!1);
                }, 3e3);
            }));
        var d;
        (t.getClickTime = function () {
          var e =
              arguments.length > 0 && void 0 !== arguments[0]
                ? arguments[0]
                : 0,
            t =
              arguments.length > 1 && void 0 !== arguments[1]
                ? arguments[1]
                : 0.1,
            n = e * t,
            r = 2 * Math.random() * n - n;
          return Math.ceil(r) + e;
        }),
          (d = (0, i.default)(
            o.default.mark(function e(t) {
              var n, i, a, s, u;
              return o.default.wrap(
                (e) => {
                  for (;;)
                    switch ((e.prev = e.next)) {
                      case 0:
                        return (
                          (n = (e, t) =>
                            e.findIndex((e) => t.indexOf(e) > -1) > -1),
                          (i = (e, t) => {
                            try {
                              var r = e.blackListConfig.isOpen;
                              return e.whiteListConfig.isOpen
                                ? n(e.whiteListConfig.urlList || [], t)
                                  ? "inWhiteList"
                                  : "notInWhiteList"
                                : r
                                  ? n(e.blackListConfig.urlList || [], t)
                                    ? "inBlackList"
                                    : "notInBlackList"
                                  : "normal";
                            } catch (e) {
                              return "normal";
                            }
                          }),
                          (a = () =>
                            new r.default((e) => {
                              c.runtime.sendMessage(
                                { action: "queryCurrentUrl" },
                                (t) => {
                                  e(t);
                                },
                              );
                            })),
                          (e.next = 5),
                          a()
                        );
                      case 5:
                        (s = e.sent),
                          (u = i(t, s)),
                          (e.t0 = u),
                          (e.next =
                            "inWhiteList" === e.t0
                              ? 10
                              : "notInWhiteList" === e.t0
                                ? 11
                                : "inBlackList" === e.t0
                                  ? 12
                                  : "notInBlackList" === e.t0
                                    ? 13
                                    : "normal" === e.t0
                                      ? 14
                                      : 15);
                        break;
                      case 10:
                      case 13:
                      case 14:
                        return e.abrupt("return", !0);
                      case 11:
                      case 12:
                        return e.abrupt("return", !1);
                      case 15:
                      case "end":
                        return e.stop();
                    }
                },
                e,
                void 0,
              );
            }),
          ));
      },
      46593: (e, t, n) => {
        e.exports = { default: n(80112), __esModule: !0 };
      },
      36803: (e, t, n) => {
        "use strict";
        t.__esModule = !0;
        var r,
          o = n(46593),
          i = (r = o) && r.__esModule ? r : { default: r };
        t.default = (e) =>
          function () {
            var t = e.apply(this, arguments);
            return new i.default((e, n) =>
              (function r(o, a) {
                try {
                  var s = t[o](a),
                    c = s.value;
                } catch (e) {
                  return void n(e);
                }
                if (!s.done)
                  return i.default.resolve(c).then(
                    (e) => {
                      r("next", e);
                    },
                    (e) => {
                      r("throw", e);
                    },
                  );
                e(c);
              })("next"),
            );
          };
      },
      94942: (e, t, n) => {
        e.exports = n(20205);
      },
      80112: (e, t, n) => {
        n(94058),
          n(91867),
          n(73871),
          n(32878),
          n(95971),
          n(22526),
          (e.exports = n(34579).Promise);
      },
      85663: (e) => {
        e.exports = (e) => {
          if ("function" != typeof e)
            throw TypeError(e + " is not a function!");
          return e;
        };
      },
      79003: (e) => {
        e.exports = () => {};
      },
      29142: (e) => {
        e.exports = (e, t, n, r) => {
          if (!(e instanceof t) || (void 0 !== r && r in e))
            throw TypeError(n + ": incorrect invocation!");
          return e;
        };
      },
      12159: (e, t, n) => {
        var r = n(36727);
        e.exports = (e) => {
          if (!r(e)) throw TypeError(e + " is not an object!");
          return e;
        };
      },
      57428: (e, t, n) => {
        var r = n(7932),
          o = n(78728),
          i = n(16531);
        e.exports = (e) => (t, n, a) => {
          var s,
            c = r(t),
            u = o(c.length),
            l = i(a, u);
          if (e && n != n) {
            for (; u > l; ) if ((s = c[l++]) != s) return !0;
          } else
            for (; u > l; l++)
              if ((e || l in c) && c[l] === n) return e || l || 0;
          return !e && -1;
        };
      },
      14677: (e, t, n) => {
        var r = n(32894),
          o = n(22939)("toStringTag"),
          i =
            "Arguments" ==
            r(
              (function () {
                return arguments;
              })(),
            );
        e.exports = (e) => {
          var t, n, a;
          return void 0 === e
            ? "Undefined"
            : null === e
              ? "Null"
              : "string" ==
                  typeof (n = ((e, t) => {
                    try {
                      return e[t];
                    } catch (e) {}
                  })((t = Object(e)), o))
                ? n
                : i
                  ? r(t)
                  : "Object" == (a = r(t)) && "function" == typeof t.callee
                    ? "Arguments"
                    : a;
        };
      },
      32894: (e) => {
        var t = {}.toString;
        e.exports = (e) => t.call(e).slice(8, -1);
      },
      34579: (e) => {
        var t = (e.exports = { version: "2.6.12" });
        "number" == typeof __e && (__e = t);
      },
      19216: (e, t, n) => {
        var r = n(85663);
        e.exports = (e, t, n) => {
          if ((r(e), void 0 === t)) return e;
          switch (n) {
            case 1:
              return (n) => e.call(t, n);
            case 2:
              return (n, r) => e.call(t, n, r);
            case 3:
              return (n, r, o) => e.call(t, n, r, o);
          }
          return function () {
            return e.apply(t, arguments);
          };
        };
      },
      8333: (e) => {
        e.exports = (e) => {
          if (null == e) throw TypeError("Can't call method on  " + e);
          return e;
        };
      },
      89666: (e, t, n) => {
        e.exports = !n(7929)(
          () => 7 != Object.defineProperty({}, "a", { get: () => 7 }).a,
        );
      },
      97467: (e, t, n) => {
        var r = n(36727),
          o = n(33938).document,
          i = r(o) && r(o.createElement);
        e.exports = (e) => (i ? o.createElement(e) : {});
      },
      73338: (e) => {
        e.exports =
          "constructor,hasOwnProperty,isPrototypeOf,propertyIsEnumerable,toLocaleString,toString,valueOf".split(
            ",",
          );
      },
      83856: (e, t, n) => {
        var r = n(33938),
          o = n(34579),
          i = n(19216),
          a = n(41818),
          s = n(27069),
          c = (e, t, n) => {
            var u,
              l,
              f,
              d = e & c.F,
              h = e & c.G,
              v = e & c.S,
              p = e & c.P,
              g = e & c.B,
              m = e & c.W,
              y = h ? o : o[t] || (o[t] = {}),
              b = y.prototype,
              w = h ? r : v ? r[t] : (r[t] || {}).prototype;
            for (u in (h && (n = t), n))
              ((l = !d && w && void 0 !== w[u]) && s(y, u)) ||
                ((f = l ? w[u] : n[u]),
                (y[u] =
                  h && "function" != typeof w[u]
                    ? n[u]
                    : g && l
                      ? i(f, r)
                      : m && w[u] == f
                        ? ((e) => {
                            var t = function (t, n, r) {
                              if (this instanceof e) {
                                switch (arguments.length) {
                                  case 0:
                                    return new e();
                                  case 1:
                                    return new e(t);
                                  case 2:
                                    return new e(t, n);
                                }
                                return new e(t, n, r);
                              }
                              return e.apply(this, arguments);
                            };
                            return (t.prototype = e.prototype), t;
                          })(f)
                        : p && "function" == typeof f
                          ? i(Function.call, f)
                          : f),
                p &&
                  (((y.virtual || (y.virtual = {}))[u] = f),
                  e & c.R && b && !b[u] && a(b, u, f)));
          };
        (c.F = 1),
          (c.G = 2),
          (c.S = 4),
          (c.P = 8),
          (c.B = 16),
          (c.W = 32),
          (c.U = 64),
          (c.R = 128),
          (e.exports = c);
      },
      7929: (e) => {
        e.exports = (e) => {
          try {
            return !!e();
          } catch (e) {
            return !0;
          }
        };
      },
      45576: (e, t, n) => {
        var r = n(19216),
          o = n(95602),
          i = n(45991),
          a = n(12159),
          s = n(78728),
          c = n(83728),
          u = {},
          l = {},
          f = (e.exports = (e, t, n, f, d) => {
            var h,
              v,
              p,
              g,
              m = d ? () => e : c(e),
              y = r(n, f, t ? 2 : 1),
              b = 0;
            if ("function" != typeof m)
              throw TypeError(e + " is not iterable!");
            if (i(m)) {
              for (h = s(e.length); h > b; b++)
                if (
                  (g = t ? y(a((v = e[b]))[0], v[1]) : y(e[b])) === u ||
                  g === l
                )
                  return g;
            } else
              for (p = m.call(e); !(v = p.next()).done; )
                if ((g = o(p, y, v.value, t)) === u || g === l) return g;
          });
        (f.BREAK = u), (f.RETURN = l);
      },
      33938: (e) => {
        var t = (e.exports =
          "undefined" != typeof window && window.Math == Math
            ? window
            : "undefined" != typeof self && self.Math == Math
              ? self
              : Function("return this")());
        "number" == typeof __g && (__g = t);
      },
      27069: (e) => {
        var t = {}.hasOwnProperty;
        e.exports = (e, n) => t.call(e, n);
      },
      41818: (e, t, n) => {
        var r = n(4743),
          o = n(83101);
        e.exports = n(89666)
          ? (e, t, n) => r.f(e, t, o(1, n))
          : (e, t, n) => ((e[t] = n), e);
      },
      54881: (e, t, n) => {
        var r = n(33938).document;
        e.exports = r && r.documentElement;
      },
      33758: (e, t, n) => {
        e.exports =
          !n(89666) &&
          !n(7929)(
            () =>
              7 !=
              Object.defineProperty(n(97467)("div"), "a", { get: () => 7 }).a,
          );
      },
      46778: (e) => {
        e.exports = (e, t, n) => {
          var r = void 0 === n;
          switch (t.length) {
            case 0:
              return r ? e() : e.call(n);
            case 1:
              return r ? e(t[0]) : e.call(n, t[0]);
            case 2:
              return r ? e(t[0], t[1]) : e.call(n, t[0], t[1]);
            case 3:
              return r ? e(t[0], t[1], t[2]) : e.call(n, t[0], t[1], t[2]);
            case 4:
              return r
                ? e(t[0], t[1], t[2], t[3])
                : e.call(n, t[0], t[1], t[2], t[3]);
          }
          return e.apply(n, t);
        };
      },
      50799: (e, t, n) => {
        var r = n(32894);
        e.exports = Object("z").propertyIsEnumerable(0)
          ? Object
          : (e) => ("String" == r(e) ? e.split("") : Object(e));
      },
      45991: (e, t, n) => {
        var r = n(15449),
          o = n(22939)("iterator"),
          i = Array.prototype;
        e.exports = (e) => void 0 !== e && (r.Array === e || i[o] === e);
      },
      36727: (e) => {
        e.exports = (e) =>
          "object" == typeof e ? null !== e : "function" == typeof e;
      },
      95602: (e, t, n) => {
        var r = n(12159);
        e.exports = (e, t, n, o) => {
          try {
            return o ? t(r(n)[0], n[1]) : t(n);
          } catch (t) {
            var i = e.return;
            throw (void 0 !== i && r(i.call(e)), t);
          }
        };
      },
      33945: (e, t, n) => {
        "use strict";
        var r = n(98989),
          o = n(83101),
          i = n(25378),
          a = {};
        n(41818)(a, n(22939)("iterator"), function () {
          return this;
        }),
          (e.exports = (e, t, n) => {
            (e.prototype = r(a, { next: o(1, n) })), i(e, t + " Iterator");
          });
      },
      45700: (e, t, n) => {
        "use strict";
        var r = n(16227),
          o = n(83856),
          i = n(57470),
          a = n(41818),
          s = n(15449),
          c = n(33945),
          u = n(25378),
          l = n(95089),
          f = n(22939)("iterator"),
          d = !([].keys && "next" in [].keys()),
          h = "keys",
          v = "values",
          p = function () {
            return this;
          };
        e.exports = (e, t, n, g, m, y, b) => {
          c(n, t, g);
          var w,
            x,
            k,
            S = (e) => {
              if (!d && e in O) return O[e];
              switch (e) {
                case h:
                case v:
                  return function () {
                    return new n(this, e);
                  };
              }
              return function () {
                return new n(this, e);
              };
            },
            C = t + " Iterator",
            R = m == v,
            T = !1,
            O = e.prototype,
            E = O[f] || O["@@iterator"] || (m && O[m]),
            I = E || S(m),
            L = m ? (R ? S("entries") : I) : void 0,
            A = ("Array" == t && O.entries) || E;
          if (
            (A &&
              (k = l(A.call(new e()))) !== Object.prototype &&
              k.next &&
              (u(k, C, !0), r || "function" == typeof k[f] || a(k, f, p)),
            R &&
              E &&
              E.name !== v &&
              ((T = !0),
              (I = function () {
                return E.call(this);
              })),
            (r && !b) || (!d && !T && O[f]) || a(O, f, I),
            (s[t] = I),
            (s[C] = p),
            m)
          )
            if (
              ((w = { values: R ? I : S(v), keys: y ? I : S(h), entries: L }),
              b)
            )
              for (x in w) x in O || i(O, x, w[x]);
            else o(o.P + o.F * (d || T), t, w);
          return w;
        };
      },
      96630: (e, t, n) => {
        var r = n(22939)("iterator"),
          o = !1;
        try {
          var i = [7][r]();
          (i.return = () => {
            o = !0;
          }),
            Array.from(i, () => {
              throw 2;
            });
        } catch (e) {}
        e.exports = (e, t) => {
          if (!t && !o) return !1;
          var n = !1;
          try {
            var i = [7],
              a = i[r]();
            (a.next = () => ({ done: (n = !0) })), (i[r] = () => a), e(i);
          } catch (e) {}
          return n;
        };
      },
      85084: (e) => {
        e.exports = (e, t) => ({ value: t, done: !!e });
      },
      15449: (e) => {
        e.exports = {};
      },
      16227: (e) => {
        e.exports = !0;
      },
      81601: (e, t, n) => {
        var r = n(33938),
          o = n(62569).set,
          i = r.MutationObserver || r.WebKitMutationObserver,
          a = r.process,
          s = r.Promise,
          c = "process" == n(32894)(a);
        e.exports = () => {
          var e,
            t,
            n,
            u = () => {
              var r, o;
              for (c && (r = a.domain) && r.exit(); e; ) {
                (o = e.fn), (e = e.next);
                try {
                  o();
                } catch (r) {
                  throw (e ? n() : (t = void 0), r);
                }
              }
              (t = void 0), r && r.enter();
            };
          if (c)
            n = () => {
              a.nextTick(u);
            };
          else if (!i || (r.navigator && r.navigator.standalone))
            if (s && s.resolve) {
              var l = s.resolve(void 0);
              n = () => {
                l.then(u);
              };
            } else
              n = () => {
                o.call(r, u);
              };
          else {
            var f = !0,
              d = document.createTextNode("");
            new i(u).observe(d, { characterData: !0 }),
              (n = () => {
                d.data = f = !f;
              });
          }
          return (r) => {
            var o = { fn: r, next: void 0 };
            t && (t.next = o), e || ((e = o), n()), (t = o);
          };
        };
      },
      59304: (e, t, n) => {
        "use strict";
        var r = n(85663);
        function o(e) {
          var t, n;
          (this.promise = new e((e, r) => {
            if (void 0 !== t || void 0 !== n)
              throw TypeError("Bad Promise constructor");
            (t = e), (n = r);
          })),
            (this.resolve = r(t)),
            (this.reject = r(n));
        }
        e.exports.f = (e) => new o(e);
      },
      98989: (e, t, n) => {
        var r = n(12159),
          o = n(57856),
          i = n(73338),
          a = n(58989)("IE_PROTO"),
          s = () => {},
          c = () => {
            var e,
              t = n(97467)("iframe"),
              r = i.length;
            for (
              t.style.display = "none",
                n(54881).appendChild(t),
                t.src = "javascript:",
                (e = t.contentWindow.document).open(),
                e.write("<script>document.F=Object</script>"),
                e.close(),
                c = e.F;
              r--;
            )
              delete c.prototype[i[r]];
            return c();
          };
        e.exports =
          Object.create ||
          ((e, t) => {
            var n;
            return (
              null !== e
                ? ((s.prototype = r(e)),
                  (n = new s()),
                  (s.prototype = null),
                  (n[a] = e))
                : (n = c()),
              void 0 === t ? n : o(n, t)
            );
          });
      },
      4743: (e, t, n) => {
        var r = n(12159),
          o = n(33758),
          i = n(33206),
          a = Object.defineProperty;
        t.f = n(89666)
          ? Object.defineProperty
          : (e, t, n) => {
              if ((r(e), (t = i(t, !0)), r(n), o))
                try {
                  return a(e, t, n);
                } catch (e) {}
              if ("get" in n || "set" in n)
                throw TypeError("Accessors not supported!");
              return "value" in n && (e[t] = n.value), e;
            };
      },
      57856: (e, t, n) => {
        var r = n(4743),
          o = n(12159),
          i = n(46162);
        e.exports = n(89666)
          ? Object.defineProperties
          : (e, t) => {
              o(e);
              for (var n, a = i(t), s = a.length, c = 0; s > c; )
                r.f(e, (n = a[c++]), t[n]);
              return e;
            };
      },
      95089: (e, t, n) => {
        var r = n(27069),
          o = n(66530),
          i = n(58989)("IE_PROTO"),
          a = Object.prototype;
        e.exports =
          Object.getPrototypeOf ||
          ((e) => (
            (e = o(e)),
            r(e, i)
              ? e[i]
              : "function" == typeof e.constructor && e instanceof e.constructor
                ? e.constructor.prototype
                : e instanceof Object
                  ? a
                  : null
          ));
      },
      12963: (e, t, n) => {
        var r = n(27069),
          o = n(7932),
          i = n(57428)(!1),
          a = n(58989)("IE_PROTO");
        e.exports = (e, t) => {
          var n,
            s = o(e),
            c = 0,
            u = [];
          for (n in s) n != a && r(s, n) && u.push(n);
          for (; t.length > c; ) r(s, (n = t[c++])) && (~i(u, n) || u.push(n));
          return u;
        };
      },
      46162: (e, t, n) => {
        var r = n(12963),
          o = n(73338);
        e.exports = Object.keys || ((e) => r(e, o));
      },
      10931: (e) => {
        e.exports = (e) => {
          try {
            return { e: !1, v: e() };
          } catch (e) {
            return { e: !0, v: e };
          }
        };
      },
      87790: (e, t, n) => {
        var r = n(12159),
          o = n(36727),
          i = n(59304);
        e.exports = (e, t) => {
          if ((r(e), o(t) && t.constructor === e)) return t;
          var n = i.f(e);
          return (0, n.resolve)(t), n.promise;
        };
      },
      83101: (e) => {
        e.exports = (e, t) => ({
          enumerable: !(1 & e),
          configurable: !(2 & e),
          writable: !(4 & e),
          value: t,
        });
      },
      48144: (e, t, n) => {
        var r = n(41818);
        e.exports = (e, t, n) => {
          for (var o in t) n && e[o] ? (e[o] = t[o]) : r(e, o, t[o]);
          return e;
        };
      },
      57470: (e, t, n) => {
        e.exports = n(41818);
      },
      39967: (e, t, n) => {
        "use strict";
        var r = n(33938),
          o = n(34579),
          i = n(4743),
          a = n(89666),
          s = n(22939)("species");
        e.exports = (e) => {
          var t = "function" == typeof o[e] ? o[e] : r[e];
          a &&
            t &&
            !t[s] &&
            i.f(t, s, {
              configurable: !0,
              get: function () {
                return this;
              },
            });
        };
      },
      25378: (e, t, n) => {
        var r = n(4743).f,
          o = n(27069),
          i = n(22939)("toStringTag");
        e.exports = (e, t, n) => {
          e &&
            !o((e = n ? e : e.prototype), i) &&
            r(e, i, { configurable: !0, value: t });
        };
      },
      58989: (e, t, n) => {
        var r = n(20250)("keys"),
          o = n(65730);
        e.exports = (e) => r[e] || (r[e] = o(e));
      },
      20250: (e, t, n) => {
        var r = n(34579),
          o = n(33938),
          i = "__core-js_shared__",
          a = o[i] || (o[i] = {});
        (e.exports = (e, t) => a[e] || (a[e] = void 0 !== t ? t : {}))(
          "versions",
          [],
        ).push({
          version: r.version,
          mode: n(16227) ? "pure" : "global",
          copyright: "© 2020 Denis Pushkarev (zloirock.ru)",
        });
      },
      32707: (e, t, n) => {
        var r = n(12159),
          o = n(85663),
          i = n(22939)("species");
        e.exports = (e, t) => {
          var n,
            a = r(e).constructor;
          return void 0 === a || null == (n = r(a)[i]) ? t : o(n);
        };
      },
      90510: (e, t, n) => {
        var r = n(11052),
          o = n(8333);
        e.exports = (e) => (t, n) => {
          var i,
            a,
            s = String(o(t)),
            c = r(n),
            u = s.length;
          return c < 0 || c >= u
            ? e
              ? ""
              : void 0
            : (i = s.charCodeAt(c)) < 55296 ||
                i > 56319 ||
                c + 1 === u ||
                (a = s.charCodeAt(c + 1)) < 56320 ||
                a > 57343
              ? e
                ? s.charAt(c)
                : i
              : e
                ? s.slice(c, c + 2)
                : a - 56320 + ((i - 55296) << 10) + 65536;
        };
      },
      62569: (e, t, n) => {
        var r,
          o,
          i,
          a = n(19216),
          s = n(46778),
          c = n(54881),
          u = n(97467),
          l = n(33938),
          f = l.process,
          d = l.setImmediate,
          h = l.clearImmediate,
          v = l.MessageChannel,
          p = l.Dispatch,
          g = 0,
          m = {},
          y = "onreadystatechange",
          b = function () {
            var e = +this;
            if (Object.hasOwn(m, e)) {
              var t = m[e];
              delete m[e], t();
            }
          },
          w = (e) => {
            b.call(e.data);
          };
        (d && h) ||
          ((d = function (e) {
            for (var t = [], n = 1; arguments.length > n; )
              t.push(arguments[n++]);
            return (
              (m[++g] = () => {
                s("function" == typeof e ? e : Function(e), t);
              }),
              r(g),
              g
            );
          }),
          (h = (e) => {
            delete m[e];
          }),
          "process" == n(32894)(f)
            ? (r = (e) => {
                f.nextTick(a(b, e, 1));
              })
            : p && p.now
              ? (r = (e) => {
                  p.now(a(b, e, 1));
                })
              : v
                ? ((i = (o = new v()).port2),
                  (o.port1.onmessage = w),
                  (r = a(i.postMessage, i, 1)))
                : l.addEventListener &&
                    "function" == typeof postMessage &&
                    !l.importScripts
                  ? ((r = (e) => {
                      l.postMessage(e + "", "*");
                    }),
                    l.addEventListener("message", w, !1))
                  : (r =
                      y in u("script")
                        ? (e) => {
                            c.appendChild(u("script")).onreadystatechange =
                              function () {
                                c.removeChild(this), b.call(e);
                              };
                          }
                        : (e) => {
                            setTimeout(a(b, e, 1), 0);
                          })),
          (e.exports = { set: d, clear: h });
      },
      16531: (e, t, n) => {
        var r = n(11052),
          o = Math.max,
          i = Math.min;
        e.exports = (e, t) => ((e = r(e)) < 0 ? o(e + t, 0) : i(e, t));
      },
      11052: (e) => {
        var t = Math.ceil,
          n = Math.floor;
        e.exports = (e) => (isNaN((e = +e)) ? 0 : (e > 0 ? n : t)(e));
      },
      7932: (e, t, n) => {
        var r = n(50799),
          o = n(8333);
        e.exports = (e) => r(o(e));
      },
      78728: (e, t, n) => {
        var r = n(11052),
          o = Math.min;
        e.exports = (e) => (e > 0 ? o(r(e), 9007199254740991) : 0);
      },
      66530: (e, t, n) => {
        var r = n(8333);
        e.exports = (e) => Object(r(e));
      },
      33206: (e, t, n) => {
        var r = n(36727);
        e.exports = (e, t) => {
          if (!r(e)) return e;
          var n, o;
          if (t && "function" == typeof (n = e.toString) && !r((o = n.call(e))))
            return o;
          if ("function" == typeof (n = e.valueOf) && !r((o = n.call(e))))
            return o;
          if (
            !t &&
            "function" == typeof (n = e.toString) &&
            !r((o = n.call(e)))
          )
            return o;
          throw TypeError("Can't convert object to primitive value");
        };
      },
      65730: (e) => {
        var t = 0,
          n = Math.random();
        e.exports = (e) =>
          "Symbol(".concat(void 0 === e ? "" : e, ")_", (++t + n).toString(36));
      },
      26640: (e, t, n) => {
        var r = n(33938).navigator;
        e.exports = (r && r.userAgent) || "";
      },
      22939: (e, t, n) => {
        var r = n(20250)("wks"),
          o = n(65730),
          i = n(33938).Symbol,
          a = "function" == typeof i;
        (e.exports = (e) =>
          r[e] || (r[e] = (a && i[e]) || (a ? i : o)("Symbol." + e))).store = r;
      },
      83728: (e, t, n) => {
        var r = n(14677),
          o = n(22939)("iterator"),
          i = n(15449);
        e.exports = n(34579).getIteratorMethod = (e) => {
          if (null != e) return e[o] || e["@@iterator"] || i[r(e)];
        };
      },
      3882: (e, t, n) => {
        "use strict";
        var r = n(79003),
          o = n(85084),
          i = n(15449),
          a = n(7932);
        (e.exports = n(45700)(
          Array,
          "Array",
          function (e, t) {
            (this._t = a(e)), (this._i = 0), (this._k = t);
          },
          function () {
            var e = this._t,
              t = this._k,
              n = this._i++;
            return !e || n >= e.length
              ? ((this._t = void 0), o(1))
              : o(0, "keys" == t ? n : "values" == t ? e[n] : [n, e[n]]);
          },
          "values",
        )),
          (i.Arguments = i.Array),
          r("keys"),
          r("values"),
          r("entries");
      },
      94058: () => {},
      32878: (e, t, n) => {
        "use strict";
        var r,
          o,
          i,
          a,
          s = n(16227),
          c = n(33938),
          u = n(19216),
          l = n(14677),
          f = n(83856),
          d = n(36727),
          h = n(85663),
          v = n(29142),
          p = n(45576),
          g = n(32707),
          m = n(62569).set,
          y = n(81601)(),
          b = n(59304),
          w = n(10931),
          x = n(26640),
          k = n(87790),
          S = "Promise",
          C = c.TypeError,
          R = c.process,
          T = R && R.versions,
          O = (T && T.v8) || "",
          E = c.Promise,
          I = "process" == l(R),
          L = () => {},
          A = (o = b.f),
          _ = !!(() => {
            try {
              var e = E.resolve(1),
                t = ((e.constructor = {})[n(22939)("species")] = (e) => {
                  e(L, L);
                });
              return (
                (I || "function" == typeof PromiseRejectionEvent) &&
                e.then(L) instanceof t &&
                0 !== O.indexOf("6.6") &&
                -1 === x.indexOf("Chrome/66")
              );
            } catch (e) {}
          })(),
          F = (e) => {
            var t;
            return !(!d(e) || "function" != typeof (t = e.then)) && t;
          },
          j = (e, t) => {
            if (!e._n) {
              e._n = !0;
              var n = e._c;
              y(() => {
                for (
                  var r = e._v,
                    o = 1 == e._s,
                    i = 0,
                    a = (t) => {
                      var n,
                        i,
                        a,
                        s = o ? t.ok : t.fail,
                        c = t.resolve,
                        u = t.reject,
                        l = t.domain;
                      try {
                        s
                          ? (o || (2 == e._h && P(e), (e._h = 1)),
                            !0 === s
                              ? (n = r)
                              : (l && l.enter(),
                                (n = s(r)),
                                l && (l.exit(), (a = !0))),
                            n === t.promise
                              ? u(C("Promise-chain cycle"))
                              : (i = F(n))
                                ? i.call(n, c, u)
                                : c(n))
                          : u(r);
                      } catch (e) {
                        l && !a && l.exit(), u(e);
                      }
                    };
                  n.length > i;
                )
                  a(n[i++]);
                (e._c = []), (e._n = !1), t && !e._h && N(e);
              });
            }
          },
          N = (e) => {
            m.call(c, () => {
              var t,
                n,
                r,
                o = e._v,
                i = M(e);
              if (
                (i &&
                  ((t = w(() => {
                    I
                      ? R.emit("unhandledRejection", o, e)
                      : (n = c.onunhandledrejection)
                        ? n({ promise: e, reason: o })
                        : (r = c.console) &&
                          r.error &&
                          r.error("Unhandled promise rejection", o);
                  })),
                  (e._h = I || M(e) ? 2 : 1)),
                (e._a = void 0),
                i && t.e)
              )
                throw t.v;
            });
          },
          M = (e) => 1 !== e._h && 0 === (e._a || e._c).length,
          P = (e) => {
            m.call(c, () => {
              var t;
              I
                ? R.emit("rejectionHandled", e)
                : (t = c.onrejectionhandled) && t({ promise: e, reason: e._v });
            });
          },
          U = function (e) {
            var t = this;
            t._d ||
              ((t._d = !0),
              ((t = t._w || t)._v = e),
              (t._s = 2),
              t._a || (t._a = t._c.slice()),
              j(t, !0));
          },
          W = function (e) {
            var t,
              n = this;
            if (!n._d) {
              (n._d = !0), (n = n._w || n);
              try {
                if (n === e) throw C("Promise can't be resolved itself");
                (t = F(e))
                  ? y(() => {
                      var r = { _w: n, _d: !1 };
                      try {
                        t.call(e, u(W, r, 1), u(U, r, 1));
                      } catch (e) {
                        U.call(r, e);
                      }
                    })
                  : ((n._v = e), (n._s = 1), j(n, !1));
              } catch (e) {
                U.call({ _w: n, _d: !1 }, e);
              }
            }
          };
        _ ||
          ((E = function (e) {
            v(this, E, S, "_h"), h(e), r.call(this);
            try {
              e(u(W, this, 1), u(U, this, 1));
            } catch (e) {
              U.call(this, e);
            }
          }),
          ((r = function (e) {
            (this._c = []),
              (this._a = void 0),
              (this._s = 0),
              (this._d = !1),
              (this._v = void 0),
              (this._h = 0),
              (this._n = !1);
          }).prototype = n(48144)(E.prototype, {
            then: function (e, t) {
              var n = A(g(this, E));
              return (
                (n.ok = "function" != typeof e || e),
                (n.fail = "function" == typeof t && t),
                (n.domain = I ? R.domain : void 0),
                this._c.push(n),
                this._a && this._a.push(n),
                this._s && j(this, !1),
                n.promise
              );
            },
            catch: function (e) {
              return this.then(void 0, e);
            },
          })),
          (i = function () {
            var e = new r();
            (this.promise = e),
              (this.resolve = u(W, e, 1)),
              (this.reject = u(U, e, 1));
          }),
          (b.f = A = (e) => (e === E || e === a ? new i(e) : o(e)))),
          f(f.G + f.W + f.F * !_, { Promise: E }),
          n(25378)(E, S),
          n(39967)(S),
          (a = n(34579).Promise),
          f(f.S + f.F * !_, S, {
            reject: function (e) {
              var t = A(this);
              return (0, t.reject)(e), t.promise;
            },
          }),
          f(f.S + f.F * (s || !_), S, {
            resolve: function (e) {
              return k(s && this === a ? E : this, e);
            },
          }),
          f(
            f.S +
              f.F *
                !(
                  _ &&
                  n(96630)((e) => {
                    E.all(e).catch(L);
                  })
                ),
            S,
            {
              all: function (e) {
                var n = A(this),
                  r = n.resolve,
                  o = n.reject,
                  i = w(() => {
                    var n = [],
                      i = 0,
                      a = 1;
                    p(e, !1, (e) => {
                      var s = i++,
                        c = !1;
                      n.push(void 0),
                        a++,
                        this.resolve(e).then((e) => {
                          c || ((c = !0), (n[s] = e), --a || r(n));
                        }, o);
                    }),
                      --a || r(n);
                  });
                return i.e && o(i.v), n.promise;
              },
              race: function (e) {
                var n = A(this),
                  r = n.reject,
                  o = w(() => {
                    p(e, !1, (e) => {
                      this.resolve(e).then(n.resolve, r);
                    });
                  });
                return o.e && r(o.v), n.promise;
              },
            },
          );
      },
      91867: (e, t, n) => {
        "use strict";
        var r = n(90510)(!0);
        n(45700)(
          String,
          "String",
          function (e) {
            (this._t = String(e)), (this._i = 0);
          },
          function () {
            var e,
              t = this._t,
              n = this._i;
            return n >= t.length
              ? { value: void 0, done: !0 }
              : ((e = r(t, n)), (this._i += e.length), { value: e, done: !1 });
          },
        );
      },
      95971: (e, t, n) => {
        "use strict";
        var r = n(83856),
          o = n(34579),
          i = n(33938),
          a = n(32707),
          s = n(87790);
        r(r.P + r.R, "Promise", {
          finally: function (e) {
            var t = a(this, o.Promise || i.Promise),
              n = "function" == typeof e;
            return this.then(
              n ? (n) => s(t, e()).then(() => n) : e,
              n
                ? (n) =>
                    s(t, e()).then(() => {
                      throw n;
                    })
                : e,
            );
          },
        });
      },
      22526: (e, t, n) => {
        "use strict";
        var r = n(83856),
          o = n(59304),
          i = n(10931);
        r(r.S, "Promise", {
          try: function (e) {
            var t = o.f(this),
              n = i(e);
            return (n.e ? t.reject : t.resolve)(n.v), t.promise;
          },
        });
      },
      73871: (e, t, n) => {
        n(3882);
        for (
          var r = n(33938),
            o = n(41818),
            i = n(15449),
            a = n(22939)("toStringTag"),
            s =
              "CSSRuleList,CSSStyleDeclaration,CSSValueList,ClientRectList,DOMRectList,DOMStringList,DOMTokenList,DataTransferItemList,FileList,HTMLAllCollection,HTMLCollection,HTMLFormElement,HTMLSelectElement,MediaList,MimeTypeArray,NamedNodeMap,NodeList,PaintRequestList,Plugin,PluginArray,SVGLengthList,SVGNumberList,SVGPathSegList,SVGPointList,SVGStringList,SVGTransformList,SourceBufferList,StyleSheetList,TextTrackCueList,TextTrackList,TouchList".split(
                ",",
              ),
            c = 0;
          c < s.length;
          c++
        ) {
          var u = s[c],
            l = r[u],
            f = l && l.prototype;
          f && !f[a] && o(f, a, u), (i[u] = i.Array);
        }
      },
      20205: (e, t, n) => {
        var r =
            (function () {
              return this;
            })() || Function("return this")(),
          o =
            r.regeneratorRuntime &&
            Object.getOwnPropertyNames(r).indexOf("regeneratorRuntime") >= 0,
          i = o && r.regeneratorRuntime;
        if (((r.regeneratorRuntime = void 0), (e.exports = n(35666)), o))
          r.regeneratorRuntime = i;
        else
          try {
            delete r.regeneratorRuntime;
          } catch (e) {
            r.regeneratorRuntime = void 0;
          }
      },
      35666: (e) => {
        !((t) => {
          "use strict";
          var n,
            r = Object.prototype,
            o = r.hasOwnProperty,
            i = "function" == typeof Symbol ? Symbol : {},
            a = i.iterator || "@@iterator",
            s = i.asyncIterator || "@@asyncIterator",
            c = i.toStringTag || "@@toStringTag",
            u = t.regeneratorRuntime;
          if (u) e.exports = u;
          else {
            (u = t.regeneratorRuntime = e.exports).wrap = b;
            var l = "suspendedStart",
              f = "suspendedYield",
              d = "executing",
              h = "completed",
              v = {},
              p = {};
            p[a] = function () {
              return this;
            };
            var g = Object.getPrototypeOf,
              m = g && g(g(L([])));
            m && m !== r && o.call(m, a) && (p = m);
            var y = (S.prototype = x.prototype = Object.create(p));
            (k.prototype = y.constructor = S),
              (S.constructor = k),
              (S[c] = k.displayName = "GeneratorFunction"),
              (u.isGeneratorFunction = (e) => {
                var t = "function" == typeof e && e.constructor;
                return (
                  !!t &&
                  (t === k || "GeneratorFunction" === (t.displayName || t.name))
                );
              }),
              (u.mark = (e) => (
                Object.setPrototypeOf
                  ? Object.setPrototypeOf(e, S)
                  : ((e.__proto__ = S), c in e || (e[c] = "GeneratorFunction")),
                (e.prototype = Object.create(y)),
                e
              )),
              (u.awrap = (e) => ({ __await: e })),
              C(R.prototype),
              (R.prototype[s] = function () {
                return this;
              }),
              (u.AsyncIterator = R),
              (u.async = (e, t, n, r) => {
                var o = new R(b(e, t, n, r));
                return u.isGeneratorFunction(t)
                  ? o
                  : o.next().then((e) => (e.done ? e.value : o.next()));
              }),
              C(y),
              (y[c] = "Generator"),
              (y[a] = function () {
                return this;
              }),
              (y.toString = () => "[object Generator]"),
              (u.keys = (e) => {
                var t = [];
                for (var n in e) t.push(n);
                return (
                  t.reverse(),
                  function n() {
                    for (; t.length; ) {
                      var r = t.pop();
                      if (r in e) return (n.value = r), (n.done = !1), n;
                    }
                    return (n.done = !0), n;
                  }
                );
              }),
              (u.values = L),
              (I.prototype = {
                constructor: I,
                reset: function (e) {
                  if (
                    ((this.prev = 0),
                    (this.next = 0),
                    (this.sent = this._sent = n),
                    (this.done = !1),
                    (this.delegate = null),
                    (this.method = "next"),
                    (this.arg = n),
                    this.tryEntries.forEach(E),
                    !e)
                  )
                    for (var t in this)
                      "t" === t.charAt(0) &&
                        o.call(this, t) &&
                        !isNaN(+t.slice(1)) &&
                        (this[t] = n);
                },
                stop: function () {
                  this.done = !0;
                  var e = this.tryEntries[0].completion;
                  if ("throw" === e.type) throw e.arg;
                  return this.rval;
                },
                dispatchException: function (e) {
                  if (this.done) throw e;
                  var t = this;
                  function r(r, o) {
                    return (
                      (s.type = "throw"),
                      (s.arg = e),
                      (t.next = r),
                      o && ((t.method = "next"), (t.arg = n)),
                      !!o
                    );
                  }
                  for (var i = this.tryEntries.length - 1; i >= 0; --i) {
                    var a = this.tryEntries[i],
                      s = a.completion;
                    if ("root" === a.tryLoc) return r("end");
                    if (a.tryLoc <= this.prev) {
                      var c = o.call(a, "catchLoc"),
                        u = o.call(a, "finallyLoc");
                      if (c && u) {
                        if (this.prev < a.catchLoc) return r(a.catchLoc, !0);
                        if (this.prev < a.finallyLoc) return r(a.finallyLoc);
                      } else if (c) {
                        if (this.prev < a.catchLoc) return r(a.catchLoc, !0);
                      } else {
                        if (!u)
                          throw new Error(
                            "try statement without catch or finally",
                          );
                        if (this.prev < a.finallyLoc) return r(a.finallyLoc);
                      }
                    }
                  }
                },
                abrupt: function (e, t) {
                  for (var n = this.tryEntries.length - 1; n >= 0; --n) {
                    var r = this.tryEntries[n];
                    if (
                      r.tryLoc <= this.prev &&
                      o.call(r, "finallyLoc") &&
                      this.prev < r.finallyLoc
                    ) {
                      var i = r;
                      break;
                    }
                  }
                  i &&
                    ("break" === e || "continue" === e) &&
                    i.tryLoc <= t &&
                    t <= i.finallyLoc &&
                    (i = null);
                  var a = i ? i.completion : {};
                  return (
                    (a.type = e),
                    (a.arg = t),
                    i
                      ? ((this.method = "next"), (this.next = i.finallyLoc), v)
                      : this.complete(a)
                  );
                },
                complete: function (e, t) {
                  if ("throw" === e.type) throw e.arg;
                  return (
                    "break" === e.type || "continue" === e.type
                      ? (this.next = e.arg)
                      : "return" === e.type
                        ? ((this.rval = this.arg = e.arg),
                          (this.method = "return"),
                          (this.next = "end"))
                        : "normal" === e.type && t && (this.next = t),
                    v
                  );
                },
                finish: function (e) {
                  for (var t = this.tryEntries.length - 1; t >= 0; --t) {
                    var n = this.tryEntries[t];
                    if (n.finallyLoc === e)
                      return this.complete(n.completion, n.afterLoc), E(n), v;
                  }
                },
                catch: function (e) {
                  for (var t = this.tryEntries.length - 1; t >= 0; --t) {
                    var n = this.tryEntries[t];
                    if (n.tryLoc === e) {
                      var r = n.completion;
                      if ("throw" === r.type) {
                        var o = r.arg;
                        E(n);
                      }
                      return o;
                    }
                  }
                  throw new Error("illegal catch attempt");
                },
                delegateYield: function (e, t, r) {
                  return (
                    (this.delegate = {
                      iterator: L(e),
                      resultName: t,
                      nextLoc: r,
                    }),
                    "next" === this.method && (this.arg = n),
                    v
                  );
                },
              });
          }
          function b(e, t, n, r) {
            var o = t && t.prototype instanceof x ? t : x,
              i = Object.create(o.prototype),
              a = new I(r || []);
            return (
              (i._invoke = ((e, t, n) => {
                var r = l;
                return (o, i) => {
                  if (r === d) throw new Error("Generator is already running");
                  if (r === h) {
                    if ("throw" === o) throw i;
                    return A();
                  }
                  for (n.method = o, n.arg = i; ; ) {
                    var a = n.delegate;
                    if (a) {
                      var s = T(a, n);
                      if (s) {
                        if (s === v) continue;
                        return s;
                      }
                    }
                    if ("next" === n.method) n.sent = n._sent = n.arg;
                    else if ("throw" === n.method) {
                      if (r === l) throw ((r = h), n.arg);
                      n.dispatchException(n.arg);
                    } else "return" === n.method && n.abrupt("return", n.arg);
                    r = d;
                    var c = w(e, t, n);
                    if ("normal" === c.type) {
                      if (((r = n.done ? h : f), c.arg === v)) continue;
                      return { value: c.arg, done: n.done };
                    }
                    "throw" === c.type &&
                      ((r = h), (n.method = "throw"), (n.arg = c.arg));
                  }
                };
              })(e, n, a)),
              i
            );
          }
          function w(e, t, n) {
            try {
              return { type: "normal", arg: e.call(t, n) };
            } catch (e) {
              return { type: "throw", arg: e };
            }
          }
          function x() {}
          function k() {}
          function S() {}
          function C(e) {
            ["next", "throw", "return"].forEach((t) => {
              e[t] = function (e) {
                return this._invoke(t, e);
              };
            });
          }
          function R(e) {
            function t(n, r, i, a) {
              var s = w(e[n], e, r);
              if ("throw" !== s.type) {
                var c = s.arg,
                  u = c.value;
                return u && "object" == typeof u && o.call(u, "__await")
                  ? Promise.resolve(u.__await).then(
                      (e) => {
                        t("next", e, i, a);
                      },
                      (e) => {
                        t("throw", e, i, a);
                      },
                    )
                  : Promise.resolve(u).then((e) => {
                      (c.value = e), i(c);
                    }, a);
              }
              a(s.arg);
            }
            var n;
            this._invoke = (e, r) => {
              function o() {
                return new Promise((n, o) => {
                  t(e, r, n, o);
                });
              }
              return (n = n ? n.then(o, o) : o());
            };
          }
          function T(e, t) {
            var r = e.iterator[t.method];
            if (r === n) {
              if (((t.delegate = null), "throw" === t.method)) {
                if (
                  e.iterator.return &&
                  ((t.method = "return"),
                  (t.arg = n),
                  T(e, t),
                  "throw" === t.method)
                )
                  return v;
                (t.method = "throw"),
                  (t.arg = new TypeError(
                    "The iterator does not provide a 'throw' method",
                  ));
              }
              return v;
            }
            var o = w(r, e.iterator, t.arg);
            if ("throw" === o.type)
              return (
                (t.method = "throw"), (t.arg = o.arg), (t.delegate = null), v
              );
            var i = o.arg;
            return i
              ? i.done
                ? ((t[e.resultName] = i.value),
                  (t.next = e.nextLoc),
                  "return" !== t.method && ((t.method = "next"), (t.arg = n)),
                  (t.delegate = null),
                  v)
                : i
              : ((t.method = "throw"),
                (t.arg = new TypeError("iterator result is not an object")),
                (t.delegate = null),
                v);
          }
          function O(e) {
            var t = { tryLoc: e[0] };
            1 in e && (t.catchLoc = e[1]),
              2 in e && ((t.finallyLoc = e[2]), (t.afterLoc = e[3])),
              this.tryEntries.push(t);
          }
          function E(e) {
            var t = e.completion || {};
            (t.type = "normal"), delete t.arg, (e.completion = t);
          }
          function I(e) {
            (this.tryEntries = [{ tryLoc: "root" }]),
              e.forEach(O, this),
              this.reset(!0);
          }
          function L(e) {
            if (e) {
              var t = e[a];
              if (t) return t.call(e);
              if ("function" == typeof e.next) return e;
              if (!isNaN(e.length)) {
                var r = -1,
                  i = function t() {
                    for (; ++r < e.length; )
                      if (o.call(e, r))
                        return (t.value = e[r]), (t.done = !1), t;
                    return (t.value = n), (t.done = !0), t;
                  };
                return (i.next = i);
              }
            }
            return { next: A };
          }
          function A() {
            return { value: n, done: !0 };
          }
        })(
          (function () {
            return this;
          })() || Function("return this")(),
        );
      },
    },
    t = {};
  function n(r) {
    var o = t[r];
    if (void 0 !== o) return o.exports;
    var i = (t[r] = { exports: {} });
    return e[r](i, i.exports, n), i.exports;
  }
  (n.n = (e) => {
    var t = e && e.__esModule ? () => e.default : () => e;
    return n.d(t, { a: t }), t;
  }),
    (n.d = (e, t) => {
      for (var r in t)
        n.o(t, r) &&
          !n.o(e, r) &&
          Object.defineProperty(e, r, { enumerable: !0, get: t[r] });
    }),
    (n.o = (e, t) => Object.hasOwn(e, t)),
    (() => {
      "use strict";
      var e = n(2493),
        t = (e, t, n, r) =>
          new (n || (n = Promise))((o, i) => {
            function a(e) {
              try {
                c(r.next(e));
              } catch (e) {
                i(e);
              }
            }
            function s(e) {
              try {
                c(r.throw(e));
              } catch (e) {
                i(e);
              }
            }
            function c(e) {
              var t;
              e.done
                ? o(e.value)
                : ((t = e.value),
                  t instanceof n
                    ? t
                    : new n((e) => {
                        e(t);
                      })).then(a, s);
            }
            c((r = r.apply(e, t || [])).next());
          }),
        r = (e, t) => {
          var n,
            r,
            o,
            i,
            a = {
              label: 0,
              sent: () => {
                if (1 & o[0]) throw o[1];
                return o[1];
              },
              trys: [],
              ops: [],
            };
          return (
            (i = { next: s(0), throw: s(1), return: s(2) }),
            "function" == typeof Symbol &&
              (i[Symbol.iterator] = function () {
                return this;
              }),
            i
          );
          function s(i) {
            return (s) =>
              ((i) => {
                if (n) throw new TypeError("Generator is already executing.");
                for (; a; )
                  try {
                    if (
                      ((n = 1),
                      r &&
                        (o =
                          2 & i[0]
                            ? r.return
                            : i[0]
                              ? r.throw || ((o = r.return) && o.call(r), 0)
                              : r.next) &&
                        !(o = o.call(r, i[1])).done)
                    )
                      return o;
                    switch (((r = 0), o && (i = [2 & i[0], o.value]), i[0])) {
                      case 0:
                      case 1:
                        o = i;
                        break;
                      case 4:
                        return a.label++, { value: i[1], done: !1 };
                      case 5:
                        a.label++, (r = i[1]), (i = [0]);
                        continue;
                      case 7:
                        (i = a.ops.pop()), a.trys.pop();
                        continue;
                      default:
                        if (
                          !((o = a.trys),
                          (o = o.length > 0 && o[o.length - 1]) ||
                            (6 !== i[0] && 2 !== i[0]))
                        ) {
                          a = 0;
                          continue;
                        }
                        if (
                          3 === i[0] &&
                          (!o || (i[1] > o[0] && i[1] < o[3]))
                        ) {
                          a.label = i[1];
                          break;
                        }
                        if (6 === i[0] && a.label < o[1]) {
                          (a.label = o[1]), (o = i);
                          break;
                        }
                        if (o && a.label < o[2]) {
                          (a.label = o[2]), a.ops.push(i);
                          break;
                        }
                        o[2] && a.ops.pop(), a.trys.pop();
                        continue;
                    }
                    i = t.call(e, a);
                  } catch (e) {
                    (i = [6, e]), (r = 0);
                  } finally {
                    n = o = 0;
                  }
                if (5 & i[0]) throw i[1];
                return { value: i[0] ? i[1] : void 0, done: !0 };
              })([i, s]);
          }
        },
        o = (() => {
          function n(e) {
            (this.resolvedTaskIdList = []),
              (this.config = e),
              chrome.runtime.onMessage.addListener((e) => {
                var n = null == e ? void 0 : e.type;
                "queryIsRecaptchaSuccessForReport" === n &&
                  (console.log("recaptchaForReport", e.result),
                  this.resolvedTaskIdList.length &&
                    (this.sendTasksResult(!!(null == e ? void 0 : e.result)),
                    this.resetResolvedTaskIdList())),
                  "queryInsertRecaptchaResolvedTaskId" === n &&
                    (null == e ? void 0 : e.taskId) &&
                    (this.insertTaskId(null == e ? void 0 : e.taskId),
                    console.log(
                      "InsertRecaptchaResolvedTaskId",
                      this.resolvedTaskIdList,
                    ));
              });
          }
          return (
            (n.prototype.resetResolvedTaskIdList = function () {
              this.resolvedTaskIdList = [];
            }),
            (n.prototype.sendTasksResult = function (n) {
              return t(this, void 0, void 0, function () {
                var t, o;
                return r(this, function (r) {
                  switch (r.label) {
                    case 0:
                      return (
                        console.log(
                          "sendRecaptchaTasksResult",
                          this.resolvedTaskIdList,
                          "isSuccess: ".concat(n),
                        ),
                        (t = { id: this.resolvedTaskIdList, isSuccess: n }),
                        [
                          4,
                          (0, e.post)(
                            new URL("report", this.config.host).href,
                            t,
                          ),
                        ]
                      );
                    case 1:
                      return (
                        (o = r.sent()),
                        console.log("sendTasksResult", o),
                        [2, o]
                      );
                  }
                });
              });
            }),
            (n.prototype.insertTaskId = function (e) {
              e &&
                (this.resolvedTaskIdList.find((t) => t === e) ||
                  this.resolvedTaskIdList.push(e));
            }),
            n
          );
        })(),
        i = (e, t, n, r) =>
          new (n || (n = Promise))((o, i) => {
            function a(e) {
              try {
                c(r.next(e));
              } catch (e) {
                i(e);
              }
            }
            function s(e) {
              try {
                c(r.throw(e));
              } catch (e) {
                i(e);
              }
            }
            function c(e) {
              var t;
              e.done
                ? o(e.value)
                : ((t = e.value),
                  t instanceof n
                    ? t
                    : new n((e) => {
                        e(t);
                      })).then(a, s);
            }
            c((r = r.apply(e, t || [])).next());
          }),
        a = (e, t) => {
          var n,
            r,
            o,
            i,
            a = {
              label: 0,
              sent: () => {
                if (1 & o[0]) throw o[1];
                return o[1];
              },
              trys: [],
              ops: [],
            };
          return (
            (i = { next: s(0), throw: s(1), return: s(2) }),
            "function" == typeof Symbol &&
              (i[Symbol.iterator] = function () {
                return this;
              }),
            i
          );
          function s(i) {
            return (s) =>
              ((i) => {
                if (n) throw new TypeError("Generator is already executing.");
                for (; a; )
                  try {
                    if (
                      ((n = 1),
                      r &&
                        (o =
                          2 & i[0]
                            ? r.return
                            : i[0]
                              ? r.throw || ((o = r.return) && o.call(r), 0)
                              : r.next) &&
                        !(o = o.call(r, i[1])).done)
                    )
                      return o;
                    switch (((r = 0), o && (i = [2 & i[0], o.value]), i[0])) {
                      case 0:
                      case 1:
                        o = i;
                        break;
                      case 4:
                        return a.label++, { value: i[1], done: !1 };
                      case 5:
                        a.label++, (r = i[1]), (i = [0]);
                        continue;
                      case 7:
                        (i = a.ops.pop()), a.trys.pop();
                        continue;
                      default:
                        if (
                          !((o = a.trys),
                          (o = o.length > 0 && o[o.length - 1]) ||
                            (6 !== i[0] && 2 !== i[0]))
                        ) {
                          a = 0;
                          continue;
                        }
                        if (
                          3 === i[0] &&
                          (!o || (i[1] > o[0] && i[1] < o[3]))
                        ) {
                          a.label = i[1];
                          break;
                        }
                        if (6 === i[0] && a.label < o[1]) {
                          (a.label = o[1]), (o = i);
                          break;
                        }
                        if (o && a.label < o[2]) {
                          (a.label = o[2]), a.ops.push(i);
                          break;
                        }
                        o[2] && a.ops.pop(), a.trys.pop();
                        continue;
                    }
                    i = t.call(e, a);
                  } catch (e) {
                    (i = [6, e]), (r = 0);
                  } finally {
                    n = o = 0;
                  }
                if (5 & i[0]) throw i[1];
                return { value: i[0] ? i[1] : void 0, done: !0 };
              })([i, s]);
          }
        },
        s = (() => {
          function t(e) {
            (this.resolvedTaskIdList = []),
              (this.config = e),
              chrome.runtime.onMessage.addListener((e) => {
                var n = null == e ? void 0 : e.type;
                "queryIsHcaptchaSuccessForReport" === n &&
                  (console.log("hcaptchaForReport", e.result),
                  this.resolvedTaskIdList.length &&
                    (this.sendTasksResult(!!(null == e ? void 0 : e.result)),
                    this.resetResolvedTaskIdList())),
                  "queryInsertHcaptchaResolvedTaskId" === n &&
                    (null == e ? void 0 : e.taskId) &&
                    (this.insertTaskId(null == e ? void 0 : e.taskId),
                    console.log(
                      "insertResolvedTaskId",
                      this.resolvedTaskIdList,
                    ));
              });
          }
          return (
            (t.prototype.resetResolvedTaskIdList = function () {
              this.resolvedTaskIdList = [];
            }),
            (t.prototype.insertTaskId = function (e) {
              e &&
                (this.resolvedTaskIdList.find((t) => t === e) ||
                  this.resolvedTaskIdList.push(e));
            }),
            (t.prototype.sendTasksResult = function (t) {
              return i(this, void 0, void 0, function () {
                var n, r;
                return a(this, function (o) {
                  switch (o.label) {
                    case 0:
                      return (
                        console.log(
                          "sendHcaptchaTasksResult",
                          this.resolvedTaskIdList,
                          "isSuccess: ".concat(t),
                        ),
                        (n = { id: this.resolvedTaskIdList, isSuccess: t }),
                        [
                          4,
                          (0, e.post)(
                            new URL("report", this.config.host).href,
                            n,
                          ),
                        ]
                      );
                    case 1:
                      return (
                        (r = o.sent()),
                        console.log("sendTasksResult", r),
                        [2, r]
                      );
                  }
                });
              });
            }),
            t
          );
        })(),
        c = n(87473),
        u = n.n(c),
        l = (e, t, n, r) =>
          new (n || (n = Promise))((o, i) => {
            function a(e) {
              try {
                c(r.next(e));
              } catch (e) {
                i(e);
              }
            }
            function s(e) {
              try {
                c(r.throw(e));
              } catch (e) {
                i(e);
              }
            }
            function c(e) {
              var t;
              e.done
                ? o(e.value)
                : ((t = e.value),
                  t instanceof n
                    ? t
                    : new n((e) => {
                        e(t);
                      })).then(a, s);
            }
            c((r = r.apply(e, t || [])).next());
          }),
        f = (e, t) => {
          var n,
            r,
            o,
            i,
            a = {
              label: 0,
              sent: () => {
                if (1 & o[0]) throw o[1];
                return o[1];
              },
              trys: [],
              ops: [],
            };
          return (
            (i = { next: s(0), throw: s(1), return: s(2) }),
            "function" == typeof Symbol &&
              (i[Symbol.iterator] = function () {
                return this;
              }),
            i
          );
          function s(i) {
            return (s) =>
              ((i) => {
                if (n) throw new TypeError("Generator is already executing.");
                for (; a; )
                  try {
                    if (
                      ((n = 1),
                      r &&
                        (o =
                          2 & i[0]
                            ? r.return
                            : i[0]
                              ? r.throw || ((o = r.return) && o.call(r), 0)
                              : r.next) &&
                        !(o = o.call(r, i[1])).done)
                    )
                      return o;
                    switch (((r = 0), o && (i = [2 & i[0], o.value]), i[0])) {
                      case 0:
                      case 1:
                        o = i;
                        break;
                      case 4:
                        return a.label++, { value: i[1], done: !1 };
                      case 5:
                        a.label++, (r = i[1]), (i = [0]);
                        continue;
                      case 7:
                        (i = a.ops.pop()), a.trys.pop();
                        continue;
                      default:
                        if (
                          !((o = a.trys),
                          (o = o.length > 0 && o[o.length - 1]) ||
                            (6 !== i[0] && 2 !== i[0]))
                        ) {
                          a = 0;
                          continue;
                        }
                        if (
                          3 === i[0] &&
                          (!o || (i[1] > o[0] && i[1] < o[3]))
                        ) {
                          a.label = i[1];
                          break;
                        }
                        if (6 === i[0] && a.label < o[1]) {
                          (a.label = o[1]), (o = i);
                          break;
                        }
                        if (o && a.label < o[2]) {
                          (a.label = o[2]), a.ops.push(i);
                          break;
                        }
                        o[2] && a.ops.pop(), a.trys.pop();
                        continue;
                    }
                    i = t.call(e, a);
                  } catch (e) {
                    (i = [6, e]), (r = 0);
                  } finally {
                    n = o = 0;
                  }
                if (5 & i[0]) throw i[1];
                return { value: i[0] ? i[1] : void 0, done: !0 };
              })([i, s]);
          }
        },
        d = (t, n) => (r, o) => (
          void 0 === o && (o = 3),
          l(void 0, void 0, void 0, function () {
            var i, a;
            return f(this, (s) => {
              switch (s.label) {
                case 0:
                  (i = 0), (s.label = 1);
                case 1:
                  return i < o ? [4, t(r)] : [3, 5];
                case 2:
                  return (null == (a = s.sent()) ? void 0 : a.length) > n
                    ? [2, a]
                    : (console.log(
                        "imageLengthThresholdLimit:"
                          .concat(1e4, ">")
                          .concat(null == a ? void 0 : a.length),
                      ),
                      [4, (0, e.delay)(1500)]);
                case 3:
                  s.sent(), (s.label = 4);
                case 4:
                  return i++, [3, 1];
                case 5:
                  return [2];
              }
            });
          })
        ),
        h = d(
          (e) =>
            l(void 0, void 0, void 0, function () {
              var t;
              return f(this, (n) => {
                switch (n.label) {
                  case 0:
                    return [4, w(e)];
                  case 1:
                    return (
                      (t = n.sent()),
                      console.log("isMoveCanvas", t),
                      t
                        ? [2, b(e)]
                        : [
                            2,
                            new Promise((t) => {
                              var n = setTimeout(() => {
                                clearTimeout(n),
                                  t(
                                    null == e
                                      ? void 0
                                      : e.toDataURL("image/jpeg", 0.3),
                                  );
                              }, 1e3);
                            }),
                          ]
                    );
                }
              });
            }),
          1e4,
        ),
        v = d(
          (t) =>
            l(void 0, void 0, void 0, function () {
              var n, r, o, i;
              return f(this, (a) => {
                switch (a.label) {
                  case 0:
                    return [4, (0, e.waitforbackground)(t)];
                  case 1:
                    return (
                      a.sent(),
                      (n =
                        null ===
                          (i =
                            null ===
                              (o =
                                null === (r = null == t ? void 0 : t.style) ||
                                void 0 === r
                                  ? void 0
                                  : r.background) || void 0 === o
                              ? void 0
                              : o.split('"')) || void 0 === i
                          ? void 0
                          : i[1]),
                      [
                        4,
                        (0, e.src2base64)(
                          n,
                          null == t ? void 0 : t.offsetWidth,
                          null == t ? void 0 : t.offsetHeight,
                        ),
                      ]
                    );
                  case 2:
                    return [2, a.sent()];
                }
              });
            }),
          5e3,
        ),
        p = d(
          (t) =>
            l(void 0, void 0, void 0, function () {
              var n, r, o, i;
              return f(this, (a) => {
                switch (a.label) {
                  case 0:
                    return [4, (0, e.waitforbackgroundWithTimeout)(t)];
                  case 1:
                    return (
                      a.sent(),
                      (n =
                        null ===
                          (i =
                            null ===
                              (o =
                                null === (r = null == t ? void 0 : t.style) ||
                                void 0 === r
                                  ? void 0
                                  : r.background) || void 0 === o
                              ? void 0
                              : o.split('"')) || void 0 === i
                          ? void 0
                          : i[1])
                        ? [
                            2,
                            (0, e.src2base64)(
                              n,
                              null == t ? void 0 : t.offsetWidth,
                              null == t ? void 0 : t.offsetHeight,
                            ),
                          ]
                        : [2]
                    );
                }
              });
            }),
          3e3,
        ),
        g = (e, t, n) => (
          void 0 === n &&
            (n = { titleColor: "#00cc00", contentColor: "#1475B2" }),
          console.log(
            "%c".concat(e, "%c").concat(t),
            "background: ".concat(
              n.titleColor,
              "; color: #fff; border-radius: 3px 0 0 3px;padding:2px 5px",
            ),
            "background: ".concat(
              n.contentColor,
              "; color: #fff; border-radius: 0 3px 3px 0;padding:2px 5px",
            ),
          )
        ),
        m = (t, n, r) =>
          l(void 0, void 0, void 0, function () {
            var o, i, a, s;
            return f(this, (c) => {
              switch (c.label) {
                case 0:
                  return (
                    g(
                      "drag_to",
                      ""
                        .concat(JSON.stringify(n), ", ")
                        .concat(JSON.stringify(r)),
                      { titleColor: "red", contentColor: "green" },
                    ),
                    t.dispatchEvent(
                      new MouseEvent("mousedown", {
                        clientX: n.x,
                        clientY: n.y,
                      }),
                    ),
                    [4, (0, e.delay)(1500)]
                  );
                case 1:
                  c.sent(),
                    (o = { x: n.x, y: n.y }),
                    (i = 50),
                    (a = { x: (r.x - n.x) / i, y: (r.y - n.y) / i }),
                    (s = 0),
                    (c.label = 2);
                case 2:
                  return s < i
                    ? ((o.x = o.x + a.x),
                      (o.y = o.y + a.y),
                      t.dispatchEvent(
                        new MouseEvent("mousemove", {
                          clientX: o.x,
                          clientY: o.y,
                        }),
                      ),
                      [4, (0, e.delay)(10)])
                    : [3, 5];
                case 3:
                  c.sent(), (c.label = 4);
                case 4:
                  return s++, [3, 2];
                case 5:
                  return (
                    t.dispatchEvent(
                      new MouseEvent("mouseup", { clientX: o.x, clientY: o.y }),
                    ),
                    [2]
                  );
              }
            });
          }),
        y = (e, t, n) => {
          var r = e.getBoundingClientRect(),
            o = t.DOMRect;
          return new Promise((e, i) => {
            chrome.runtime.sendMessage({ action: "screenshot" }, (i) =>
              l(void 0, void 0, void 0, function () {
                var a, s;
                return f(this, (c) => {
                  switch (c.label) {
                    case 0:
                      return [
                        4,
                        ((u = i),
                        new Promise((e) => {
                          var t = new Image();
                          (t.onload = () =>
                            e({ width: t.width, height: t.height })),
                            (t.src = u);
                        })),
                      ];
                    case 1:
                      return (
                        (a = c.sent()),
                        ((s = new Image()).onload = () => {
                          var i,
                            c,
                            u = document.createElement("canvas"),
                            l = u.getContext("2d"),
                            f = a.width / t.topClientWidth;
                          (u.width = r.width * f),
                            (u.height = r.height * f),
                            null == l ||
                              l.drawImage(
                                s,
                                (r.x +
                                  (null !== (i = null == o ? void 0 : o.x) &&
                                  void 0 !== i
                                    ? i
                                    : 0)) *
                                  f,
                                (r.y +
                                  (null !== (c = null == o ? void 0 : o.y) &&
                                  void 0 !== c
                                    ? c
                                    : 0)) *
                                  f,
                                r.width * f,
                                r.height * f,
                                0,
                                0,
                                r.width * f,
                                r.height * f,
                              ),
                            e(n ? u.toDataURL(n.type, n.rate) : u.toDataURL());
                        }),
                        (s.src = i),
                        [2]
                      );
                  }
                  var u;
                });
              }),
            );
            var a = setTimeout(() => {
              e("timeout"), clearTimeout(a);
            }, 5e3);
          });
        };
      function b(e) {
        return l(this, void 0, void 0, function () {
          var t, n, r, o;
          return f(this, (i) => {
            switch (i.label) {
              case 0:
                if ((1e3, 5, 0 === e.width || 0 === e.height))
                  throw new Error("Canvas dimensions cannot be zero");
                (t = 200),
                  (n = Math.ceil(5)),
                  console.log("start catch ".concat(n, " frame")),
                  (r = []),
                  (o = 0),
                  (i.label = 1);
              case 1:
                return o < n
                  ? (r.push(e.toDataURL("image/jpeg", 0.2)),
                    o < n - 1
                      ? [4, new Promise((e) => setTimeout(e, t))]
                      : [3, 3])
                  : [3, 4];
              case 2:
                i.sent(), (i.label = 3);
              case 3:
                return o++, [3, 1];
              case 4:
                return [
                  2,
                  new Promise((n, o) => {
                    var i = {
                      images: r,
                      gifWidth: e.width,
                      gifHeight: e.height,
                      interval: t / 1e3,
                      quality: 10,
                      sampleInterval: 10,
                    };
                    u().createGIF(i, (e) => {
                      e.error
                        ? o(
                            new Error(
                              "GIFshot 错误: ".concat(
                                e.errorMsg || "Unknown error",
                              ),
                            ),
                          )
                        : n(e.image);
                    });
                  }),
                ];
            }
          });
        });
      }
      function w(t) {
        return l(this, void 0, void 0, function () {
          var n, r, o;
          return f(this, (i) => {
            switch (i.label) {
              case 0:
                return t
                  ? ((n = null == t ? void 0 : t.toDataURL("image/jpeg", 0.1)),
                    [4, (0, e.delay)(100)])
                  : [2, !1];
              case 1:
                return (
                  i.sent(),
                  (r = null == t ? void 0 : t.toDataURL("image/jpeg", 0.1)),
                  [4, (0, e.delay)(100)]
                );
              case 2:
                return (
                  i.sent(),
                  (o = null == t ? void 0 : t.toDataURL("image/jpeg", 0.1)),
                  n !== r || n !== o || r !== o ? [2, !0] : [2, !1]
                );
            }
          });
        });
      }
      var x = function () {
          return (
            (x =
              Object.assign ||
              function (e) {
                for (var t, n = 1, r = arguments.length; n < r; n++)
                  for (var o in (t = arguments[n]))
                    Object.hasOwn(t, o) && (e[o] = t[o]);
                return e;
              }),
            x.apply(this, arguments)
          );
        },
        k = (e) =>
          "funcaptcha" === e ? "top" : "awsCaptcha" === e ? "self" : "parent",
        S = (e, t, n) => {
          void 0 === n && (n = ""),
            e.allowJsInject &&
              R({
                config: e,
                target: k(n),
                type: "workStatusChange",
                data: { result: t },
              });
        },
        C = (e) => {
          var t = e.type,
            n = e.data,
            r = x({ action: "contentMsg", type: t }, n);
          chrome.runtime.sendMessage(r);
        },
        R = (e) => {
          var t,
            n,
            r,
            o = e.config,
            i = e.target,
            a = e.type,
            s = e.data,
            c = e.targetFrames,
            u = o.postMassageKeyObj,
            l = [
              "workStatusChange",
              "initWorkStatus",
              "queryJsControlFlagAnswer",
              "queryJsControlFlag",
              "jsControl",
              "isHcaptchaSuccessForJsControl",
              "isRecaptchaSuccessForJsControl",
            ];
          if (o.allowJsInject || !l.includes(a)) {
            var f = l.includes(a) ? "crx" : u.crx,
              d = l.includes(a) ? "type" : u.type,
              h = x((((t = {})[f] = "yesCaptcha"), (t[d] = a), t), s);
            if (null == c ? void 0 : c.length)
              for (var v = 0; v < c.length; v++)
                c[v].contentWindow.postMessage(h, "*");
            else {
              if ("child" === i) {
                var p = document.getElementsByTagName("IFRAME");
                for (v = 0; v < p.length; v++)
                  p[v].contentWindow.postMessage(h, "*");
              }
              "parent" === i &&
                (null ===
                  (n =
                    null === window || void 0 === window
                      ? void 0
                      : window.parent) ||
                  void 0 === n ||
                  n.postMessage(h, "*")),
                "top" === i &&
                  (null ===
                    (r =
                      null === window || void 0 === window
                        ? void 0
                        : window.top) ||
                    void 0 === r ||
                    r.postMessage(h, "*")),
                "self" === i && window.postMessage(h);
            }
          }
        },
        T = (e) =>
          !!e &&
          !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length),
        O = (e) => chrome.i18n.getMessage(e);
      /hcaptcha\S*\.com(.*?)frame=(checkbox|checkbox-invisible)/.test(
        location.href,
      ),
        /hcaptcha\S*\.com(.*?)frame=checkbox-invisible/.test(location.href);
      function E(e) {
        return (
          null != e &&
          "object" == typeof e &&
          !0 === e["@@functional/placeholder"]
        );
      }
      function I(e) {
        return function t(n) {
          return 0 === arguments.length || E(n) ? t : e.apply(this, arguments);
        };
      }
      function L(e) {
        return function t(n, r) {
          switch (arguments.length) {
            case 0:
              return t;
            case 1:
              return E(n) ? t : I((t) => e(n, t));
            default:
              return E(n) && E(r)
                ? t
                : E(n)
                  ? I((t) => e(t, r))
                  : E(r)
                    ? I((t) => e(n, t))
                    : e(n, r);
          }
        };
      }
      const A =
        Array.isArray ||
        ((e) =>
          null != e &&
          e.length >= 0 &&
          "[object Array]" === Object.prototype.toString.call(e));
      function _(e) {
        return null != e && "function" == typeof e["@@transducer/step"];
      }
      function F(e, t, n) {
        return function () {
          if (0 === arguments.length) return n();
          var r = arguments[arguments.length - 1];
          if (!A(r)) {
            for (var o = 0; o < e.length; ) {
              if ("function" == typeof r[e[o]])
                return r[e[o]].apply(
                  r,
                  Array.prototype.slice.call(arguments, 0, -1),
                );
              o += 1;
            }
            if (_(r)) {
              var i = t.apply(
                null,
                Array.prototype.slice.call(arguments, 0, -1),
              );
              return i(r);
            }
          }
          return n.apply(this, arguments);
        };
      }
      const j = {
        init: function () {
          return this.xf["@@transducer/init"]();
        },
        result: function (e) {
          return this.xf["@@transducer/result"](e);
        },
      };
      function N(e, t) {
        for (var n = 0, r = t.length, o = Array(r); n < r; )
          (o[n] = e(t[n])), (n += 1);
        return o;
      }
      function M(e) {
        return "[object String]" === Object.prototype.toString.call(e);
      }
      const P = I(
        (e) =>
          !!A(e) ||
          (!!e &&
            "object" == typeof e &&
            !M(e) &&
            (0 === e.length ||
              (e.length > 0 &&
                Object.hasOwn(e, 0) &&
                Object.hasOwn(e, e.length - 1)))),
      );
      var U = (() => {
        function e(e) {
          this.f = e;
        }
        return (
          (e.prototype["@@transducer/init"] = () => {
            throw new Error("init not implemented on XWrap");
          }),
          (e.prototype["@@transducer/result"] = (e) => e),
          (e.prototype["@@transducer/step"] = function (e, t) {
            return this.f(e, t);
          }),
          e
        );
      })();
      function W(e, t) {
        switch (e) {
          case 0:
            return function () {
              return t.apply(this, arguments);
            };
          case 1:
            return function (e) {
              return t.apply(this, arguments);
            };
          case 2:
            return function (e, n) {
              return t.apply(this, arguments);
            };
          case 3:
            return function (e, n, r) {
              return t.apply(this, arguments);
            };
          case 4:
            return function (e, n, r, o) {
              return t.apply(this, arguments);
            };
          case 5:
            return function (e, n, r, o, i) {
              return t.apply(this, arguments);
            };
          case 6:
            return function (e, n, r, o, i, a) {
              return t.apply(this, arguments);
            };
          case 7:
            return function (e, n, r, o, i, a, s) {
              return t.apply(this, arguments);
            };
          case 8:
            return function (e, n, r, o, i, a, s, c) {
              return t.apply(this, arguments);
            };
          case 9:
            return function (e, n, r, o, i, a, s, c, u) {
              return t.apply(this, arguments);
            };
          case 10:
            return function (e, n, r, o, i, a, s, c, u, l) {
              return t.apply(this, arguments);
            };
          default:
            throw new Error(
              "First argument to _arity must be a non-negative integer no greater than ten",
            );
        }
      }
      const q = L((e, t) =>
        W(e.length, function () {
          return e.apply(t, arguments);
        }),
      );
      function H(e, t, n) {
        for (var r = n.next(); !r.done; ) {
          if (
            (t = e["@@transducer/step"](t, r.value)) &&
            t["@@transducer/reduced"]
          ) {
            t = t["@@transducer/value"];
            break;
          }
          r = n.next();
        }
        return e["@@transducer/result"](t);
      }
      function V(e, t, n, r) {
        return e["@@transducer/result"](n[r](q(e["@@transducer/step"], e), t));
      }
      var D = "undefined" != typeof Symbol ? Symbol.iterator : "@@iterator";
      function B(e, t, n) {
        if (("function" == typeof e && (e = ((e) => new U(e))(e)), P(n)))
          return ((e, t, n) => {
            for (var r = 0, o = n.length; r < o; ) {
              if (
                (t = e["@@transducer/step"](t, n[r])) &&
                t["@@transducer/reduced"]
              ) {
                t = t["@@transducer/value"];
                break;
              }
              r += 1;
            }
            return e["@@transducer/result"](t);
          })(e, t, n);
        if ("function" == typeof n["fantasy-land/reduce"])
          return V(e, t, n, "fantasy-land/reduce");
        if (null != n[D]) return H(e, t, n[D]());
        if ("function" == typeof n.next) return H(e, t, n);
        if ("function" == typeof n.reduce) return V(e, t, n, "reduce");
        throw new TypeError("reduce: list must be array or iterable");
      }
      function G(e, t) {
        return Object.hasOwn(t, e);
      }
      var z = Object.prototype.toString;
      const Y = (function () {
        return "[object Arguments]" === z.call(arguments)
          ? (e) => "[object Arguments]" === z.call(e)
          : (e) => G("callee", e);
      })();
      var K = !{ toString: null }.propertyIsEnumerable("toString"),
        X = [
          "constructor",
          "valueOf",
          "isPrototypeOf",
          "toString",
          "propertyIsEnumerable",
          "hasOwnProperty",
          "toLocaleString",
        ],
        J = (function () {
          return arguments.propertyIsEnumerable("length");
        })(),
        Z = (e, t) => {
          for (var n = 0; n < e.length; ) {
            if (e[n] === t) return !0;
            n += 1;
          }
          return !1;
        };
      const Q =
        "function" != typeof Object.keys || J
          ? I((e) => {
              if (Object(e) !== e) return [];
              var t,
                n,
                r = [],
                o = J && Y(e);
              for (t in e)
                !G(t, e) || (o && "length" === t) || (r[r.length] = t);
              if (K)
                for (n = X.length - 1; n >= 0; )
                  G((t = X[n]), e) && !Z(r, t) && (r[r.length] = t), (n -= 1);
              return r;
            })
          : I((e) => (Object(e) !== e ? [] : Object.keys(e)));
      Number.isInteger;
      function $(e) {
        return function t(n, r, o) {
          switch (arguments.length) {
            case 0:
              return t;
            case 1:
              return E(n) ? t : L((t, r) => e(n, t, r));
            case 2:
              return E(n) && E(r)
                ? t
                : E(n)
                  ? L((t, n) => e(t, r, n))
                  : E(r)
                    ? L((t, r) => e(n, t, r))
                    : I((t) => e(n, r, t));
            default:
              return E(n) && E(r) && E(o)
                ? t
                : E(n) && E(r)
                  ? L((t, n) => e(t, n, o))
                  : E(n) && E(o)
                    ? L((t, n) => e(t, r, n))
                    : E(r) && E(o)
                      ? L((t, r) => e(n, t, r))
                      : E(n)
                        ? I((t) => e(t, r, o))
                        : E(r)
                          ? I((t) => e(n, t, o))
                          : E(o)
                            ? I((t) => e(n, r, t))
                            : e(n, r, o);
          }
        };
      }
      const ee = $(B);
      function te(e, t) {
        return function () {
          return t.call(this, e.apply(this, arguments));
        };
      }
      function ne(e, t) {
        return function () {
          var n = arguments.length;
          if (0 === n) return t();
          var r = arguments[n - 1];
          return A(r) || "function" != typeof r[e]
            ? t.apply(this, arguments)
            : r[e].apply(r, Array.prototype.slice.call(arguments, 0, n - 1));
        };
      }
      const re = $(
        ne("slice", (e, t, n) => Array.prototype.slice.call(n, e, t)),
      );
      const oe = I(ne("tail", re(1, 1 / 0)));
      function ie() {
        if (0 === arguments.length)
          throw new Error("pipe requires at least one argument");
        return W(arguments[0].length, ee(te, arguments[0], oe(arguments)));
      }
      function ae(e) {
        for (var t, n = []; !(t = e.next()).done; ) n.push(t.value);
        return n;
      }
      function se(e, t, n) {
        for (var r = 0, o = n.length; r < o; ) {
          if (e(t, n[r])) return !0;
          r += 1;
        }
        return !1;
      }
      const ce =
        "function" == typeof Object.is
          ? Object.is
          : (e, t) => (e === t ? 0 !== e || 1 / e == 1 / t : e != e && t != t);
      const ue = I((e) =>
        null === e
          ? "Null"
          : void 0 === e
            ? "Undefined"
            : Object.prototype.toString.call(e).slice(8, -1),
      );
      function le(e, t, n, r) {
        var o = ae(e);
        function i(e, t) {
          return fe(e, t, n.slice(), r.slice());
        }
        return !se((e, t) => !se(i, t, e), ae(t), o);
      }
      function fe(e, t, n, r) {
        if (ce(e, t)) return !0;
        var o,
          i,
          a = ue(e);
        if (a !== ue(t)) return !1;
        if (
          "function" == typeof e["fantasy-land/equals"] ||
          "function" == typeof t["fantasy-land/equals"]
        )
          return (
            "function" == typeof e["fantasy-land/equals"] &&
            e["fantasy-land/equals"](t) &&
            "function" == typeof t["fantasy-land/equals"] &&
            t["fantasy-land/equals"](e)
          );
        if ("function" == typeof e.equals || "function" == typeof t.equals)
          return (
            "function" == typeof e.equals &&
            e.equals(t) &&
            "function" == typeof t.equals &&
            t.equals(e)
          );
        switch (a) {
          case "Arguments":
          case "Array":
          case "Object":
            if (
              "function" == typeof e.constructor &&
              "Promise" ===
                ((o = e.constructor),
                null == (i = String(o).match(/^function (\w*)/)) ? "" : i[1])
            )
              return e === t;
            break;
          case "Boolean":
          case "Number":
          case "String":
            if (typeof e != typeof t || !ce(e.valueOf(), t.valueOf()))
              return !1;
            break;
          case "Date":
            if (!ce(e.valueOf(), t.valueOf())) return !1;
            break;
          case "Error":
            return e.name === t.name && e.message === t.message;
          case "RegExp":
            if (
              e.source !== t.source ||
              e.global !== t.global ||
              e.ignoreCase !== t.ignoreCase ||
              e.multiline !== t.multiline ||
              e.sticky !== t.sticky ||
              e.unicode !== t.unicode
            )
              return !1;
        }
        for (var s = n.length - 1; s >= 0; ) {
          if (n[s] === e) return r[s] === t;
          s -= 1;
        }
        switch (a) {
          case "Map":
            return (
              e.size === t.size &&
              le(e.entries(), t.entries(), n.concat([e]), r.concat([t]))
            );
          case "Set":
            return (
              e.size === t.size &&
              le(e.values(), t.values(), n.concat([e]), r.concat([t]))
            );
          case "Arguments":
          case "Array":
          case "Object":
          case "Boolean":
          case "Number":
          case "String":
          case "Date":
          case "Error":
          case "RegExp":
          case "Int8Array":
          case "Uint8Array":
          case "Uint8ClampedArray":
          case "Int16Array":
          case "Uint16Array":
          case "Int32Array":
          case "Uint32Array":
          case "Float32Array":
          case "Float64Array":
          case "ArrayBuffer":
            break;
          default:
            return !1;
        }
        var c = Q(e);
        if (c.length !== Q(t).length) return !1;
        var u = n.concat([e]),
          l = r.concat([t]);
        for (s = c.length - 1; s >= 0; ) {
          var f = c[s];
          if (!G(f, t) || !fe(t[f], e[f], u, l)) return !1;
          s -= 1;
        }
        return !0;
      }
      const de = L((e, t) => fe(e, t, [], []));
      function he(e, t) {
        return (
          ((e, t, n) => {
            var r, o;
            if ("function" == typeof e.indexOf)
              switch (typeof t) {
                case "number":
                  if (0 === t) {
                    for (r = 1 / t; n < e.length; ) {
                      if (0 === (o = e[n]) && 1 / o === r) return n;
                      n += 1;
                    }
                    return -1;
                  }
                  if (t != t) {
                    for (; n < e.length; ) {
                      if ("number" == typeof (o = e[n]) && o != o) return n;
                      n += 1;
                    }
                    return -1;
                  }
                  return e.indexOf(t, n);
                case "string":
                case "boolean":
                case "function":
                case "undefined":
                  return e.indexOf(t, n);
                case "object":
                  if (null === t) return e.indexOf(t, n);
              }
            for (; n < e.length; ) {
              if (de(e[n], t)) return n;
              n += 1;
            }
            return -1;
          })(t, e, 0) >= 0
        );
      }
      function ve(e) {
        return (
          '"' +
          e
            .replace(/\\/g, "\\\\")
            .replace(/[\b]/g, "\\b")
            .replace(/\f/g, "\\f")
            .replace(/\n/g, "\\n")
            .replace(/\r/g, "\\r")
            .replace(/\t/g, "\\t")
            .replace(/\v/g, "\\v")
            .replace(/\0/g, "\\0")
            .replace(/"/g, '\\"') +
          '"'
        );
      }
      var pe = (e) => (e < 10 ? "0" : "") + e;
      const ge =
        "function" == typeof Date.prototype.toISOString
          ? (e) => e.toISOString()
          : (e) =>
              e.getUTCFullYear() +
              "-" +
              pe(e.getUTCMonth() + 1) +
              "-" +
              pe(e.getUTCDate()) +
              "T" +
              pe(e.getUTCHours()) +
              ":" +
              pe(e.getUTCMinutes()) +
              ":" +
              pe(e.getUTCSeconds()) +
              "." +
              (e.getUTCMilliseconds() / 1e3).toFixed(3).slice(2, 5) +
              "Z";
      var me = (() => {
        function e(e, t) {
          (this.xf = t), (this.f = e);
        }
        return (
          (e.prototype["@@transducer/init"] = j.init),
          (e.prototype["@@transducer/result"] = j.result),
          (e.prototype["@@transducer/step"] = function (e, t) {
            return this.f(t) ? this.xf["@@transducer/step"](e, t) : e;
          }),
          e
        );
      })();
      const ye = L(
        F(
          ["fantasy-land/filter", "filter"],
          L((e, t) => new me(e, t)),
          (e, t) => (
            (n = t),
            "[object Object]" === Object.prototype.toString.call(n)
              ? B((n, r) => (e(t[r]) && (n[r] = t[r]), n), {}, Q(t))
              : ((e, t) => {
                  for (var n = 0, r = t.length, o = []; n < r; )
                    e(t[n]) && (o[o.length] = t[n]), (n += 1);
                  return o;
                })(e, t)
          ),
        ),
      );
      const be = L((e, t) =>
        ye(
          ((n = e),
          function () {
            return !n.apply(this, arguments);
          }),
          t,
        ),
      );
      function we(e, t) {
        var n = (n) => {
            var r = t.concat([e]);
            return he(n, r) ? "<Circular>" : we(n, r);
          },
          r = (e, t) => N((t) => ve(t) + ": " + n(e[t]), t.slice().sort());
        switch (Object.prototype.toString.call(e)) {
          case "[object Arguments]":
            return (
              "(function() { return arguments; }(" + N(n, e).join(", ") + "))"
            );
          case "[object Array]":
            return (
              "[" +
              N(n, e)
                .concat(
                  r(
                    e,
                    be((e) => /^\d+$/.test(e), Q(e)),
                  ),
                )
                .join(", ") +
              "]"
            );
          case "[object Boolean]":
            return "object" == typeof e
              ? "new Boolean(" + n(e.valueOf()) + ")"
              : e.toString();
          case "[object Date]":
            return (
              "new Date(" + (isNaN(e.valueOf()) ? n(NaN) : ve(ge(e))) + ")"
            );
          case "[object Null]":
            return "null";
          case "[object Number]":
            return "object" == typeof e
              ? "new Number(" + n(e.valueOf()) + ")"
              : 1 / e == -1 / 0
                ? "-0"
                : e.toString(10);
          case "[object String]":
            return "object" == typeof e
              ? "new String(" + n(e.valueOf()) + ")"
              : ve(e);
          case "[object Undefined]":
            return "undefined";
          default:
            if ("function" == typeof e.toString) {
              var o = e.toString();
              if ("[object Object]" !== o) return o;
            }
            return "{" + r(e, Q(e)).join(", ") + "}";
        }
      }
      "function" == typeof Object.assign && Object.assign;
      function xe(e, t) {
        if (
          null == t ||
          !((e) => {
            var t = Object.prototype.toString.call(e);
            return (
              "[object Function]" === t ||
              "[object AsyncFunction]" === t ||
              "[object GeneratorFunction]" === t ||
              "[object AsyncGeneratorFunction]" === t
            );
          })(t.then)
        )
          throw new TypeError(
            "`" + e + "` expected a Promise, received " + we(t, []),
          );
      }
      const ke = L((e, t) => (xe("andThen", t), t.then(e)));
      var Se = "\t\n\v\f\r                　\u2028\u2029\ufeff";
      String.prototype.trim;
      var Ce = (e, t, n, r) =>
          new (n || (n = Promise))((o, i) => {
            function a(e) {
              try {
                c(r.next(e));
              } catch (e) {
                i(e);
              }
            }
            function s(e) {
              try {
                c(r.throw(e));
              } catch (e) {
                i(e);
              }
            }
            function c(e) {
              var t;
              e.done
                ? o(e.value)
                : ((t = e.value),
                  t instanceof n
                    ? t
                    : new n((e) => {
                        e(t);
                      })).then(a, s);
            }
            c((r = r.apply(e, t || [])).next());
          }),
        Re = (e, t) => {
          var n,
            r,
            o,
            i,
            a = {
              label: 0,
              sent: () => {
                if (1 & o[0]) throw o[1];
                return o[1];
              },
              trys: [],
              ops: [],
            };
          return (
            (i = { next: s(0), throw: s(1), return: s(2) }),
            "function" == typeof Symbol &&
              (i[Symbol.iterator] = function () {
                return this;
              }),
            i
          );
          function s(i) {
            return (s) =>
              ((i) => {
                if (n) throw new TypeError("Generator is already executing.");
                for (; a; )
                  try {
                    if (
                      ((n = 1),
                      r &&
                        (o =
                          2 & i[0]
                            ? r.return
                            : i[0]
                              ? r.throw || ((o = r.return) && o.call(r), 0)
                              : r.next) &&
                        !(o = o.call(r, i[1])).done)
                    )
                      return o;
                    switch (((r = 0), o && (i = [2 & i[0], o.value]), i[0])) {
                      case 0:
                      case 1:
                        o = i;
                        break;
                      case 4:
                        return a.label++, { value: i[1], done: !1 };
                      case 5:
                        a.label++, (r = i[1]), (i = [0]);
                        continue;
                      case 7:
                        (i = a.ops.pop()), a.trys.pop();
                        continue;
                      default:
                        if (
                          !((o = a.trys),
                          (o = o.length > 0 && o[o.length - 1]) ||
                            (6 !== i[0] && 2 !== i[0]))
                        ) {
                          a = 0;
                          continue;
                        }
                        if (
                          3 === i[0] &&
                          (!o || (i[1] > o[0] && i[1] < o[3]))
                        ) {
                          a.label = i[1];
                          break;
                        }
                        if (6 === i[0] && a.label < o[1]) {
                          (a.label = o[1]), (o = i);
                          break;
                        }
                        if (o && a.label < o[2]) {
                          (a.label = o[2]), a.ops.push(i);
                          break;
                        }
                        o[2] && a.ops.pop(), a.trys.pop();
                        continue;
                    }
                    i = t.call(e, a);
                  } catch (e) {
                    (i = [6, e]), (r = 0);
                  } finally {
                    n = o = 0;
                  }
                if (5 & i[0]) throw i[1];
                return { value: i[0] ? i[1] : void 0, done: !0 };
              })([i, s]);
          }
        },
        Te = function (e, t, n) {
          if (n || 2 === arguments.length)
            for (var r, o = 0, i = t.length; o < i; o++)
              (!r && o in t) ||
                (r || (r = Array.prototype.slice.call(t, 0, o)), (r[o] = t[o]));
          return e.concat(r || Array.prototype.slice.call(t));
        },
        Oe =
          ((() => {
            function t(t) {
              var n, r, o;
              ((this.isSendFailedRecResult = !1),
              (this.isResolving = !1),
              (this.verifyTimes = 0),
              (this.hasChangeCaptchaLanguage = !1),
              (this.stopSudokuObserver = () => {
                var e;
                return null === (e = this.sudokuObserver) || void 0 === e
                  ? void 0
                  : e.disconnect();
              }),
              (this.stopSudokuProcessing = () => (this.isResolving = !1)),
              (this.startSudokuObserver = () => {
                var e,
                  t = document.body;
                this.sudokuObserver || this.getSudokuObserver(),
                  null === (e = this.sudokuObserver) ||
                    void 0 === e ||
                    e.observe(t, {
                      childList: !0,
                      subtree: !0,
                      attributes: !0,
                    });
              }),
              (this.getSudokuObserver = () => {
                this.sudokuObserver = new MutationObserver((e) => {
                  var t = ((e) => {
                    var t,
                      n,
                      r = e.filter((e) => "childList" === e.type),
                      o = ((e) => {
                        var t,
                          n,
                          r,
                          o,
                          i,
                          a,
                          s,
                          c,
                          u,
                          l,
                          f,
                          d,
                          h = e.filter(
                            (e) => "challenge-view" === e.target.className,
                          ),
                          v = h.find((e) => {
                            var t, n;
                            return (
                              "task-grid" ===
                              (null ===
                                (n =
                                  null ===
                                    (t = null == e ? void 0 : e.addedNodes) ||
                                  void 0 === t
                                    ? void 0
                                    : t[0]) || void 0 === n
                                ? void 0
                                : n.className)
                            );
                          });
                        if (v) return "sudokuChange";
                        var p = e.filter(
                            (e) => "task-answers" === e.target.className,
                          ),
                          g = p.length;
                        return "challenge-answer" ===
                          (null ===
                            (r =
                              null ===
                                (n =
                                  null ===
                                    (t = null == p ? void 0 : p[g - 1]) ||
                                  void 0 === t
                                    ? void 0
                                    : t.addedNodes) || void 0 === n
                                ? void 0
                                : n[0]) || void 0 === r
                            ? void 0
                            : r.className)
                          ? "oneForThreeChange"
                          : "challenge-answer" ===
                              (null ===
                                (a =
                                  null ===
                                    (i =
                                      null ===
                                        (o = null == p ? void 0 : p[g - 1]) ||
                                      void 0 === o
                                        ? void 0
                                        : o.removedNodes) || void 0 === i
                                    ? void 0
                                    : i[0]) || void 0 === a
                                ? void 0
                                : a.className)
                            ? "oneForThreeClose"
                            : "task-grid" ===
                                  (null ===
                                    (u =
                                      null ===
                                        (c =
                                          null ===
                                            (s = null == h ? void 0 : h[0]) ||
                                          void 0 === s
                                            ? void 0
                                            : s.removedNodes) || void 0 === c
                                        ? void 0
                                        : c[0]) || void 0 === u
                                    ? void 0
                                    : u.className) ||
                                "task-grid" ===
                                  (null ===
                                    (d =
                                      null ===
                                        (f =
                                          null ===
                                            (l = null == h ? void 0 : h[1]) ||
                                          void 0 === l
                                            ? void 0
                                            : l.removedNodes) || void 0 === f
                                        ? void 0
                                        : f[0]) || void 0 === d
                                    ? void 0
                                    : d.className)
                              ? "sudokuClose"
                              : void 0;
                      })(r);
                    if (o) return o;
                    var i = e.filter((e) => {
                      var t;
                      return (
                        "CANVAS" ===
                        (null === (t = e.target) || void 0 === t
                          ? void 0
                          : t.tagName)
                      );
                    });
                    if (2 === i.length) {
                      var a = i[0],
                        s = i[1];
                      if (
                        "CANVAS" ===
                          (null === (t = a.target) || void 0 === t
                            ? void 0
                            : t.tagName) &&
                        "width" === (null == a ? void 0 : a.attributeName) &&
                        "CANVAS" ===
                          (null === (n = s.target) || void 0 === n
                            ? void 0
                            : n.tagName) &&
                        "height" === (null == s ? void 0 : s.attributeName)
                      )
                        return "canvasChange";
                    }
                    var c = r.filter((e) => {
                      var t, n, r;
                      return (
                        "challenge-container" ===
                          (null === (t = null == e ? void 0 : e.target) ||
                          void 0 === t
                            ? void 0
                            : t.className) &&
                        "challenge" ===
                          (null ===
                            (r =
                              null === (n = e.removedNodes) || void 0 === n
                                ? void 0
                                : n[0]) || void 0 === r
                            ? void 0
                            : r.className)
                      );
                    });
                    return c.length ? "challengeClose" : "unknown";
                  })(e);
                  switch (
                    ("unknown" !== t &&
                      (g("节点变化", t),
                      (this.isResolving = !1),
                      (this.resolvingType = "")),
                    t)
                  ) {
                    case "sudokuChange":
                      setTimeout(this.doChallenge, 20);
                      break;
                    case "oneForThreeChange":
                    case "canvasChange":
                      setTimeout(this.debounceDoChallenge, 20);
                      break;
                    case "oneForThreeClose":
                    case "sudokuClose":
                    case "challengeClose":
                      C({ type: "queryIsHcaptchaSuccess" });
                  }
                });
              }),
              (this.stoppable = (e, t) => (
                void 0 === t && (t = !1),
                (n) =>
                  new Promise((r) =>
                    Ce(this, void 0, void 0, function () {
                      var o, i;
                      return Re(this, (s) => {
                        switch (s.label) {
                          case 0:
                            return (
                              (o = setInterval(() => {
                                this.isResolving ||
                                  (clearInterval(o),
                                  g("Abort!!!!!!", "", {
                                    titleColor: "black",
                                    contentColor: "black",
                                  }),
                                  r({ isSuccess: !1, isNeedRefresh: t }));
                              }, 10)),
                              [4, e(n)]
                            );
                          case 1:
                            return (i = s.sent()), clearInterval(o), r(i), [2];
                        }
                      });
                    }),
                  )
              )),
              (this.doChallenge = () =>
                Ce(this, void 0, void 0, function () {
                  var t,
                    n,
                    r,
                    o,
                    i,
                    a,
                    s,
                    c,
                    u,
                    d = this;
                  return Re(this, function (h) {
                    switch (h.label) {
                      case 0:
                        return (
                          h.trys.push([0, 10, , 11]),
                          [
                            4,
                            ((v = new Promise((e) => {
                              var t = (r) => {
                                "responseIsHcaptchaChallengeFrameInContent" ===
                                  (null == r ? void 0 : r.type) &&
                                  (e(r.result),
                                  clearTimeout(n),
                                  chrome.runtime.onMessage.removeListener(t));
                              };
                              chrome.runtime.onMessage.addListener(t);
                              var n = setTimeout(() => {
                                e(!0),
                                  clearTimeout(n),
                                  chrome.runtime.onMessage.removeListener(t);
                              }, 2e3);
                            })),
                            C({
                              type: "queryIsHcaptchaChallengeFrameInContent",
                            }),
                            v),
                          ]
                        );
                      case 1:
                        return h.sent()
                          ? this.isResolving
                            ? [3, 8]
                            : (S(this.config, "working"),
                              (0, e.message)({
                                text: O("content_message_2"),
                                color: "green",
                              }),
                              (t = this.config.isOpenEndTimes),
                              (n = Number(
                                null !==
                                  (a =
                                    null === (i = this.config) || void 0 === i
                                      ? void 0
                                      : i.endTimes) && void 0 !== a
                                  ? a
                                  : 99,
                              )),
                              t && this.verifyTimes >= n
                                ? ((0, e.message)({
                                    text:
                                      null === (s = O("content_message_11")) ||
                                      void 0 === s
                                        ? void 0
                                        : s.replace(
                                            "xxx",
                                            null === (c = this.config) ||
                                              void 0 === c
                                              ? void 0
                                              : c.endTimes,
                                          ),
                                    color: "red",
                                  }),
                                  [2])
                                : ((r = setTimeout(() => {
                                    (d.isResolving = !1), d.refreshSudoku();
                                  }, 3e4)),
                                  this.hasChangeCaptchaLanguage ||
                                  !(null === (u = this.config.hcaptchaConfig) ||
                                  void 0 === u
                                    ? void 0
                                    : u.isSwitchToEnglishContent)
                                    ? [3, 3]
                                    : [
                                        4,
                                        l(void 0, void 0, void 0, function () {
                                          var t, n;
                                          return f(this, (r) => {
                                            switch (r.label) {
                                              case 0:
                                                return (t =
                                                  document.querySelector(
                                                    "#display-language",
                                                  ))
                                                  ? (null == t || t.click(),
                                                    [4, (0, e.delay)(500)])
                                                  : [2];
                                              case 1:
                                                return (
                                                  r.sent(),
                                                  (n = Array.from(
                                                    document.querySelectorAll(
                                                      "#language-list > div.scroll-container > div",
                                                    ),
                                                  ).find(
                                                    (e) =>
                                                      "English" === e.innerText,
                                                  ))
                                                    ? (n.click(),
                                                      [4, (0, e.delay)(500)])
                                                    : [2]
                                                );
                                              case 2:
                                                return r.sent(), [2];
                                            }
                                          });
                                        }),
                                      ]))
                          : [2];
                      case 2:
                        h.sent(),
                          (this.hasChangeCaptchaLanguage = !0),
                          (h.label = 3);
                      case 3:
                        return (
                          (this.isResolving = !0),
                          (o = void 0),
                          this.isCanvasChallenge()
                            ? (console.log("canvas challenge"),
                              [
                                4,
                                this.stoppable(this.resolveCanvasChallenge)({
                                  isSuccess: !0,
                                }),
                              ])
                            : [3, 5]
                        );
                      case 4:
                        return (o = h.sent()), [3, 7];
                      case 5:
                        return (
                          console.log("Sudoku challenge"),
                          [4, this.resolveSudokuChallenge()]
                        );
                      case 6:
                        (o = h.sent()), (h.label = 7);
                      case 7:
                        return (
                          (this.isResolving = !1),
                          this.verifyTimes++,
                          console.log("processResult", o),
                          clearTimeout(r),
                          (null == o ? void 0 : o.isNeedRefresh) &&
                            (g("refresh", "refresh", {
                              titleColor: "black",
                              contentColor: "black",
                            }),
                            this.refreshSudoku()),
                          S(this.config, "done"),
                          [3, 9]
                        );
                      case 8:
                        g("存在重复操作", "存在重复操作", {
                          titleColor: "red",
                          contentColor: "red",
                        }),
                          (h.label = 9);
                      case 9:
                        return [3, 11];
                      case 10:
                        return (
                          h.sent(),
                          (this.isResolving = !1),
                          this.refreshSudoku(),
                          [3, 11]
                        );
                      case 11:
                        return [2];
                    }
                    var v;
                  });
                })),
              (this.resolveSudokuChallenge = () =>
                Ce(this, void 0, void 0, function () {
                  var t,
                    n,
                    r,
                    o,
                    i = this;
                  return Re(this, function (a) {
                    switch (a.label) {
                      case 0:
                        return (
                          (t = (t) => {
                            var n = t.isSuccess,
                              r = t.isOneForThree,
                              o = t.isNeedRefresh;
                            return Ce(i, void 0, void 0, function () {
                              var t, i, a, s, c, u, l, f, d, h;
                              return Re(this, (m) => {
                                switch (m.label) {
                                  case 0:
                                    return (
                                      g("process", "getQueryData", {
                                        titleColor: "red",
                                        contentColor: "green",
                                      }),
                                      n
                                        ? [4, (0, e.delay)(20)]
                                        : [
                                            2,
                                            { isSuccess: !1, isNeedRefresh: o },
                                          ]
                                    );
                                  case 1:
                                    return (
                                      m.sent(),
                                      r
                                        ? ((t = Array.from(
                                            document.querySelectorAll(
                                              ".answer-example .image-wrapper .image",
                                            ),
                                          )),
                                          (a = Array.from(
                                            document.querySelectorAll(
                                              ".task-image .image-wrapper .image",
                                            ),
                                          )),
                                          (t = Te(Te([], a, !0), t, !0)))
                                        : ((t = Array.from(
                                            document.querySelectorAll(
                                              ".task-image .wrapper .image",
                                            ),
                                          )),
                                          (i = Array.from(
                                            document.querySelectorAll(
                                              ".challenge-header .image",
                                            ),
                                          ))),
                                      (s = t.map((e) => v(e, 3))),
                                      [4, Promise.all(s)]
                                    );
                                  case 2:
                                    return (c = m.sent()).length &&
                                      (null == c ? void 0 : c[0])
                                      ? ((u =
                                          null !==
                                            (f =
                                              null == i
                                                ? void 0
                                                : i.map((e) => p(e, 1))) &&
                                          void 0 !== f
                                            ? f
                                            : []),
                                        [4, Promise.all(u)])
                                      : ((0, e.message)({
                                          text: "get canvas image failed",
                                          color: "red",
                                        }),
                                        [
                                          2,
                                          { isSuccess: !1, isNeedRefresh: !0 },
                                        ]);
                                  case 3:
                                    return (
                                      (l = m.sent().filter((e) => !!e)),
                                      (null !==
                                        (d = null == l ? void 0 : l.length) &&
                                      void 0 !== d
                                        ? d
                                        : 0) !==
                                      (null !==
                                        (h = null == i ? void 0 : i.length) &&
                                      void 0 !== h
                                        ? h
                                        : 0)
                                        ? [
                                            2,
                                            {
                                              isSuccess: !1,
                                              isNeedRefresh: !0,
                                            },
                                          ]
                                        : [
                                            2,
                                            {
                                              isSuccess: !0,
                                              base64List: c,
                                              imageList: t,
                                              isOneForThree: r,
                                              anchors: l,
                                            },
                                          ]
                                    );
                                }
                              });
                            });
                          }),
                          (n = (t) => {
                            var n = t.isSuccess,
                              r = t.base64List,
                              o = t.imageList,
                              a = t.isOneForThree,
                              s = t.anchors,
                              c = t.isNeedRefresh;
                            return Ce(i, void 0, void 0, function () {
                              var t,
                                i,
                                u,
                                l,
                                f,
                                d,
                                h,
                                v,
                                p,
                                m,
                                y,
                                b,
                                w,
                                x,
                                k,
                                S,
                                C;
                              return Re(this, function (R) {
                                switch (R.label) {
                                  case 0:
                                    if (
                                      (g("process", "getResponse", {
                                        titleColor: "red",
                                        contentColor: "green",
                                      }),
                                      !n)
                                    )
                                      return [
                                        2,
                                        { isSuccess: !1, isNeedRefresh: c },
                                      ];
                                    (0, e.message)({
                                      text: O("content_message_5"),
                                      color: "green",
                                    }),
                                      (t = document.querySelector(
                                        ".prompt-text",
                                      )
                                        ? null ===
                                            (p =
                                              document.querySelector(
                                                ".prompt-text",
                                              )) || void 0 === p
                                          ? void 0
                                          : p.innerText
                                        : ""),
                                      (i = {
                                        clientKey:
                                          null === (m = this.config) ||
                                          void 0 === m
                                            ? void 0
                                            : m.clientKey,
                                        task: {
                                          type: "HCaptchaClassification",
                                          queries: r,
                                          question: t,
                                          anchors: s,
                                        },
                                        callurl: (0, e.getParentUrl)(),
                                      }),
                                      (R.label = 1);
                                  case 1:
                                    return (
                                      R.trys.push([1, 3, , 4]),
                                      (u =
                                        null === (y = this.config) ||
                                        void 0 === y
                                          ? void 0
                                          : y.network),
                                      (l = u.hcaptchaVerifyFailDelay),
                                      (f = void 0 === l ? 1e3 : l),
                                      (d = u.hcaptchaVerifyTry),
                                      (h = void 0 === d ? 1 : d),
                                      [4, this.createTask(i, f, h)]
                                    );
                                  case 2:
                                    return 0 === (v = R.sent()).errorId
                                      ? (a &&
                                          (v.solution.objects =
                                            null ===
                                              (w =
                                                null ===
                                                  (b =
                                                    null == v
                                                      ? void 0
                                                      : v.solution) ||
                                                void 0 === b
                                                  ? void 0
                                                  : b.labels) || void 0 === w
                                              ? void 0
                                              : w.map((e, t, n) => {
                                                  var r;
                                                  if (0 === t) return !1;
                                                  n[0];
                                                  return (
                                                    (null == e
                                                      ? void 0
                                                      : e[0]) ===
                                                    (null ===
                                                      (r =
                                                        null == n
                                                          ? void 0
                                                          : n[0]) ||
                                                    void 0 === r
                                                      ? void 0
                                                      : r[0])
                                                  );
                                                })),
                                        [
                                          2,
                                          {
                                            isSuccess: !0,
                                            verifyResponse: v,
                                            imageList: o,
                                            isOneForThree: a,
                                          },
                                        ])
                                      : ((0, e.message)({
                                          text:
                                            null == v
                                              ? void 0
                                              : v.errorDescription,
                                          color: "green",
                                        }),
                                        (0, e.notneedcontinue)(v.errorCode)
                                          ? ((null == v
                                              ? void 0
                                              : v.errorDescription) &&
                                              (0, e.message)({
                                                text:
                                                  null == v
                                                    ? void 0
                                                    : v.errorDescription,
                                                color: "red",
                                              }),
                                            [
                                              2,
                                              {
                                                isSuccess: !1,
                                                isNeedRefresh: !1,
                                              },
                                            ])
                                          : [
                                              2,
                                              {
                                                isSuccess: !1,
                                                isNeedRefresh:
                                                  (null ===
                                                    (k =
                                                      null ===
                                                        (x = this.config) ||
                                                      void 0 === x
                                                        ? void 0
                                                        : x.hcaptchaConfig) ||
                                                  void 0 === k
                                                    ? void 0
                                                    : k.isAutoRefresh) && !0,
                                              },
                                            ]);
                                  case 3:
                                    return (
                                      R.sent(),
                                      (0, e.message)({
                                        text: O("content_message_9"),
                                        color: "red",
                                      }),
                                      [
                                        2,
                                        {
                                          isSuccess: !1,
                                          isNeedRefresh:
                                            (null ===
                                              (C =
                                                null === (S = this.config) ||
                                                void 0 === S
                                                  ? void 0
                                                  : S.hcaptchaConfig) ||
                                            void 0 === C
                                              ? void 0
                                              : C.isAutoRefresh) && !0,
                                        },
                                      ]
                                    );
                                  case 4:
                                    return [2];
                                }
                              });
                            });
                          }),
                          (r = (t) => {
                            var n = t.isSuccess,
                              r = t.verifyResponse,
                              o = t.imageList,
                              a = t.isOneForThree,
                              s = t.isNeedRefresh;
                            return Ce(i, void 0, void 0, function () {
                              var t, i, c, u, l, f, d, h, v, p, m, y, b, w;
                              return Re(this, function (x) {
                                switch (x.label) {
                                  case 0:
                                    if (
                                      (g("process", "selectImage", {
                                        titleColor: "red",
                                        contentColor: "green",
                                      }),
                                      !n)
                                    )
                                      return [
                                        2,
                                        { isSuccess: !1, isNeedRefresh: s },
                                      ];
                                    if (!o)
                                      return [
                                        2,
                                        { isSuccess: !1, isNeedRefresh: s },
                                      ];
                                    (0, e.message)({
                                      text: O("content_message_6"),
                                      color: "green",
                                    }),
                                      (t =
                                        null !==
                                          (d =
                                            null === (f = this.config) ||
                                            void 0 === f
                                              ? void 0
                                              : f.times) && void 0 !== d
                                          ? d
                                          : 100),
                                      (i =
                                        null !==
                                          (v =
                                            null ===
                                              (h =
                                                null == r
                                                  ? void 0
                                                  : r.solution) || void 0 === h
                                              ? void 0
                                              : h.objects) && void 0 !== v
                                          ? v
                                          : []),
                                      console.log(i),
                                      null ===
                                        (p =
                                          document.querySelector(
                                            ".display-error",
                                          )) ||
                                        void 0 === p ||
                                        p.dispatchEvent(
                                          new MouseEvent("mousedown", {
                                            bubbles: !0,
                                          }),
                                        ),
                                      (c = 0),
                                      (x.label = 1);
                                  case 1:
                                    return c < i.length
                                      ? ((u = i[c]),
                                        this.isResolving
                                          ? !u || a
                                            ? [3, 3]
                                            : (null ===
                                                (m =
                                                  null == o ? void 0 : o[c]) ||
                                                void 0 === m ||
                                                m.click(),
                                              [
                                                4,
                                                (0, e.delay)(
                                                  (0, e.getClickTime)(
                                                    Number(t),
                                                  ),
                                                ),
                                              ])
                                          : [
                                              2,
                                              {
                                                isSuccess: !1,
                                                isNeedRefresh: s,
                                              },
                                            ])
                                      : [3, 5];
                                  case 2:
                                    x.sent(), (x.label = 3);
                                  case 3:
                                    a &&
                                      u &&
                                      (l =
                                        null ===
                                          (w =
                                            null ===
                                              (b =
                                                null ===
                                                  (y =
                                                    null == o
                                                      ? void 0
                                                      : o[c]) || void 0 === y
                                                  ? void 0
                                                  : y.parentElement) ||
                                            void 0 === b
                                              ? void 0
                                              : b.parentElement) || void 0 === w
                                          ? void 0
                                          : w.parentElement) &&
                                      l.dispatchEvent(
                                        new MouseEvent("mouseup"),
                                      ),
                                      (x.label = 4);
                                  case 4:
                                    return c++, [3, 1];
                                  case 5:
                                    return [
                                      2,
                                      {
                                        isSuccess: !0,
                                        isOneForThree: a,
                                        isNeedRefresh: s,
                                      },
                                    ];
                                }
                              });
                            });
                          }),
                          (o = (t) => {
                            var n = t.isSuccess,
                              r = t.isOneForThree,
                              o = t.isNeedRefresh;
                            return Ce(i, void 0, void 0, function () {
                              var t, i, a, s, c;
                              return Re(this, function (u) {
                                switch (u.label) {
                                  case 0:
                                    return (
                                      g("process", "submit", {
                                        titleColor: "red",
                                        contentColor: "green",
                                      }),
                                      n
                                        ? this.config
                                          ? (
                                              null === (s = this.config) ||
                                              void 0 === s
                                                ? void 0
                                                : s.isAutoSubmit
                                            )
                                            ? ((t = Number(
                                                (null === (c = this.config) ||
                                                void 0 === c
                                                  ? void 0
                                                  : c.times) || 100,
                                              )),
                                              (i =
                                                10 * t >= 500 ? 10 * t : 500),
                                              [
                                                4,
                                                (0, e.waitFor)(
                                                  ".button-submit",
                                                ),
                                              ])
                                            : [
                                                2,
                                                {
                                                  isSuccess: !0,
                                                  isNeedRefresh: o,
                                                },
                                              ]
                                          : [
                                              2,
                                              {
                                                isSuccess: !1,
                                                isNeedRefresh: o,
                                              },
                                            ]
                                        : [
                                            2,
                                            { isSuccess: !1, isNeedRefresh: o },
                                          ]
                                    );
                                  case 1:
                                    return u.sent(), [4, (0, e.delay)(i)];
                                  case 2:
                                    return (
                                      u.sent(),
                                      (0, e.message)({
                                        text: O("content_message_7"),
                                        color: "green",
                                      }),
                                      null ==
                                        (a =
                                          document.querySelector(
                                            ".button-submit",
                                          )) || a.click(),
                                      [
                                        2,
                                        {
                                          isSuccess: !0,
                                          isOneForThree: r,
                                          isNeedRefresh: o,
                                        },
                                      ]
                                    );
                                }
                              });
                            });
                          }),
                          [
                            4,
                            ie(
                              () => {
                                if (
                                  (g("process", "neededParamValidation", {
                                    titleColor: "red",
                                    contentColor: "green",
                                  }),
                                  !document.querySelector(".prompt-text"))
                                )
                                  return { isSuccess: !1 };
                                if (!document.querySelector(".button-submit"))
                                  return { isSuccess: !1 };
                                var e =
                                  null === document || void 0 === document
                                    ? void 0
                                    : document.querySelector(".display-error");
                                null == e ||
                                  e.dispatchEvent(
                                    new MouseEvent("mousedown", {
                                      bubbles: !0,
                                    }),
                                  );
                                var t = i.isOneForThreeChallenge();
                                return t
                                  ? { isSuccess: !1 }
                                  : { isSuccess: !0, isOneForThree: t };
                              },
                              this.stoppable(t),
                              ke(this.stoppable(n)),
                              ke(this.stoppable(r)),
                              ke(this.stoppable(o)),
                            )(),
                          ]
                        );
                      case 1:
                        return [2, a.sent()];
                    }
                  });
                })),
              (this.resolveCanvasChallenge = () =>
                Ce(this, void 0, void 0, function () {
                  var t,
                    n,
                    r,
                    o,
                    i,
                    a,
                    s,
                    c,
                    u,
                    d,
                    v,
                    b,
                    x,
                    k,
                    S,
                    R,
                    T,
                    E,
                    I,
                    L,
                    A,
                    _,
                    F,
                    j,
                    N,
                    M,
                    P,
                    U,
                    W,
                    q,
                    H,
                    V,
                    D,
                    B,
                    G,
                    z,
                    Y,
                    K,
                    X,
                    J,
                    Z,
                    Q,
                    $,
                    ee,
                    te,
                    ne,
                    re,
                    oe = this;
                  return Re(this, function (ie) {
                    switch (ie.label) {
                      case 0:
                        (t = 1e3), (ie.label = 1);
                      case 1:
                        return (
                          ie.trys.push([1, 28, , 29]),
                          (0, e.message)({
                            text: O("content_message_2"),
                            color: "green",
                          }),
                          null ===
                            (N = document.querySelector(".display-error")) ||
                            void 0 === N ||
                            N.dispatchEvent(
                              new MouseEvent("mousedown", { bubbles: !0 }),
                            ),
                          [
                            4,
                            (0, e.delay)(
                              Number(
                                null !==
                                  (P =
                                    null === (M = this.config) || void 0 === M
                                      ? void 0
                                      : M.times) && void 0 !== P
                                  ? P
                                  : 0,
                              ) + 2e3,
                            ),
                          ]
                        );
                      case 2:
                        return (
                          ie.sent(),
                          (n = document.getElementsByTagName("canvas")[0]),
                          (r = document.querySelector(
                            ".challenge-header .image",
                          )),
                          (
                            null ==
                            (o = document.querySelector(".prompt-text")
                              ? null ===
                                  (U =
                                    document.querySelector(".prompt-text")) ||
                                void 0 === U
                                ? void 0
                                : U.innerText
                              : "")
                              ? void 0
                              : o.length
                          )
                            ? [4, w(n)]
                            : (console.log("no title"),
                              [2, { isSuccess: !1, isNeedRefresh: !1 }])
                        );
                      case 3:
                        return ie.sent() &&
                          (null === (W = this.config.hcaptchaConfig) ||
                          void 0 === W
                            ? void 0
                            : W.isPassMoveCanvasChallenge)
                          ? (console.log("pass move canvas"),
                            [2, { isSuccess: !1, isNeedRefresh: !0 }])
                          : ((i = void 0),
                            (a = void 0),
                            n ? [4, h(n)] : [3, 5]);
                      case 4:
                        (i = ie.sent()), (ie.label = 5);
                      case 5:
                        return r ? [4, p(r)] : [3, 7];
                      case 6:
                        (a = ie.sent()), (ie.label = 7);
                      case 7:
                        return i || !n
                          ? [3, 12]
                          : [
                              4,
                              l(void 0, void 0, void 0, function () {
                                var e;
                                return f(
                                  this,
                                  (t) => (
                                    (e = new Promise((e) => {
                                      var t = (r) => {
                                        if (
                                          "responseHcaptchaChallengeIframeRect" ===
                                          (null == r ? void 0 : r.type)
                                        ) {
                                          var o = r.resultList.find(
                                            (e) =>
                                              (null == e ? void 0 : e.src) ===
                                              location.href,
                                          );
                                          o && e(o.result),
                                            clearTimeout(n),
                                            chrome.runtime.onMessage.removeListener(
                                              t,
                                            );
                                        }
                                      };
                                      chrome.runtime.onMessage.addListener(t);
                                      var n = setTimeout(() => {
                                        e(!1),
                                          clearTimeout(n),
                                          chrome.runtime.onMessage.removeListener(
                                            t,
                                          );
                                      }, 1e3);
                                    })),
                                    C({
                                      type: "queryHcaptchaChallengeIframeRect",
                                    }),
                                    [2, e]
                                  ),
                                );
                              }),
                            ];
                      case 8:
                        return (s = ie.sent())
                          ? [3, 10]
                          : [
                              4,
                              l(void 0, void 0, void 0, function () {
                                var e;
                                return f(
                                  this,
                                  (t) => (
                                    (e = new Promise((e) => {
                                      var t = (n) => {
                                        "responseHcaptchaChallengeIframeRect2" ===
                                          (null == n ? void 0 : n.type) &&
                                          (null == n
                                            ? void 0
                                            : n.receiverHref) ===
                                            location.href &&
                                          (e(n.result),
                                          window.removeEventListener(
                                            "message",
                                            t,
                                          ));
                                      };
                                      chrome.runtime.onMessage.addListener(t);
                                      var n = setTimeout(() => {
                                        e(!1), clearTimeout(n);
                                      }, 1e3);
                                    })),
                                    C({
                                      type: "queryHcaptchaChallengeIframeRect2",
                                      data: { href: location.href },
                                    }),
                                    [2, e]
                                  ),
                                );
                              }),
                            ];
                      case 9:
                        (s = ie.sent()), (ie.label = 10);
                      case 10:
                        return s
                          ? [4, y(n, s, { type: "image/jpeg", rate: 0.3 })]
                          : ((0, e.message)({
                              text: "get image failed please check your browser",
                              color: "red",
                            }),
                            [2, { isSuccess: !1, isNeedRefresh: !1 }]);
                      case 11:
                        (i = ie.sent()), (ie.label = 12);
                      case 12:
                        return (
                          g(
                            "get imageBase64",
                            "length: ".concat(null == i ? void 0 : i.length),
                            { titleColor: "red", contentColor: "green" },
                          ),
                          (null == i ? void 0 : i.length) && "timeout" !== i
                            ? (null == i ? void 0 : i.length) < t
                              ? (console.log("imageBase64", i),
                                (0, e.message)({
                                  text: "get image failed please check your browser",
                                  color: "red",
                                }),
                                [2, { isSuccess: !1, isNeedRefresh: !1 }])
                              : ((c = {
                                  clientKey:
                                    null === (q = this.config) || void 0 === q
                                      ? void 0
                                      : q.clientKey,
                                  task: {
                                    type: "HCaptchaClassification",
                                    queries: i,
                                    question: o,
                                  },
                                  callurl: (0, e.getParentUrl)(),
                                }),
                                a && (c.task.anchors = [a]),
                                (u =
                                  null === (H = this.config) || void 0 === H
                                    ? void 0
                                    : H.network),
                                (d = u.hcaptchaVerifyFailDelay),
                                void 0 === d ? 1e3 : d,
                                (v = u.hcaptchaVerifyTry),
                                (b = void 0 === v ? 1 : v),
                                this.isResolving
                                  ? ((0, e.message)({
                                      text: O("content_message_5"),
                                      color: "green",
                                    }),
                                    [4, this.createTask(c, 1e4, b)])
                                  : (g("Abort!!!!!!", "", {
                                      titleColor: "black",
                                      contentColor: "black",
                                    }),
                                    [2, { isSuccess: !1, isNeedRefresh: !1 }]))
                            : [2, { isSuccess: !1, isNeedRefresh: !0 }]
                        );
                      case 13:
                        return (
                          (x = ie.sent()),
                          g(
                            "get response",
                            "errorCode: ".concat(
                              null == x ? void 0 : x.errorCode,
                            ),
                            { titleColor: "red", contentColor: "green" },
                          ),
                          x.errorCode
                            ? (0, e.notneedcontinue)(x.errorCode)
                              ? ((null == x ? void 0 : x.errorDescription) &&
                                  (0, e.message)({
                                    text:
                                      null == x ? void 0 : x.errorDescription,
                                    color: "red",
                                  }),
                                [2, { isSuccess: !1, isNeedRefresh: !1 }])
                              : [2, { isSuccess: !1, isNeedRefresh: !0 }]
                            : ((k =
                                null !==
                                  (D =
                                    null ===
                                      (V = null == x ? void 0 : x.solution) ||
                                    void 0 === V
                                      ? void 0
                                      : V.box) && void 0 !== D
                                  ? D
                                  : []),
                              (
                                null === (B = null == k ? void 0 : k[0]) ||
                                void 0 === B
                                  ? void 0
                                  : B.start
                              )
                                ? ((S = Number(
                                    n.style.width.replace("px", ""),
                                  )),
                                  [
                                    4,
                                    ((ae = i),
                                    new Promise((e, t) => {
                                      var n = new Image();
                                      (n.onload = () => {
                                        e({
                                          width: n.naturalWidth,
                                          height: n.naturalHeight,
                                        });
                                      }),
                                        (n.onerror = t),
                                        (n.src = ae);
                                    })),
                                  ])
                                : [3, 21])
                        );
                      case 14:
                        (R = ie.sent()),
                          console.log(k, R),
                          (T = S / (null == R ? void 0 : R.width)),
                          (0, e.message)({
                            text: O("content_message_6"),
                            color: "green",
                          }),
                          (F = 0),
                          (ie.label = 15);
                      case 15:
                        return F < k.length
                          ? ((E = k[F]),
                            (I = { x: E.start[0] * T, y: E.start[1] * T }),
                            (L = { x: E.end[0] * T, y: E.end[1] * T }),
                            [4, (0, e.delay)(600)])
                          : [3, 20];
                      case 16:
                        return ie.sent(), [4, m(n, I, L)];
                      case 17:
                        return (
                          ie.sent(),
                          [
                            4,
                            (0, e.delay)(
                              Number(
                                null !==
                                  (z =
                                    null === (G = this.config) || void 0 === G
                                      ? void 0
                                      : G.times) && void 0 !== z
                                  ? z
                                  : 0,
                              ) + 500,
                            ),
                          ]
                        );
                      case 18:
                        ie.sent(), (ie.label = 19);
                      case 19:
                        return F++, [3, 15];
                      case 20:
                        return [3, 26];
                      case 21:
                        if (
                          ((A = (t, n, r) =>
                            Ce(oe, void 0, void 0, function () {
                              var o, i, a, s, c, u;
                              return Re(this, (l) => {
                                switch (l.label) {
                                  case 0:
                                    return (
                                      (o = Number(r.width)),
                                      (i = Number(r.height)),
                                      (a = Number(
                                        r.style.width.replace("px", ""),
                                      )),
                                      (s = Number(
                                        r.style.height.replace("px", ""),
                                      )),
                                      (c = Number(t) * (a / o) + 10),
                                      (u = Number(n) * (s / i) + 10),
                                      c &&
                                        u &&
                                        r.dispatchEvent(
                                          new MouseEvent("mousedown", {
                                            clientX: c,
                                            clientY: u,
                                          }),
                                        ),
                                      r.dispatchEvent(
                                        new TouchEvent("touchstart", {
                                          bubbles: !0,
                                          touches: [
                                            new Touch({
                                              target: r,
                                              identifier: Date.now(),
                                              pageX: c,
                                              pageY: u,
                                            }),
                                          ],
                                        }),
                                      ),
                                      [4, (0, e.delay)(100)]
                                    );
                                  case 1:
                                    return (
                                      l.sent(),
                                      c &&
                                        u &&
                                        r.dispatchEvent(
                                          new MouseEvent("mouseup", {
                                            clientX: c,
                                            clientY: u,
                                          }),
                                        ),
                                      r.dispatchEvent(
                                        new TouchEvent("touchend", {
                                          bubbles: !0,
                                          touches: [
                                            new Touch({
                                              target: r,
                                              identifier: Date.now(),
                                              pageX: c,
                                              pageY: u,
                                            }),
                                          ],
                                        }),
                                      ),
                                      [2]
                                    );
                                }
                              });
                            })),
                          !(null ==
                          (_ =
                            null !==
                              (K =
                                null ===
                                  (Y = null == x ? void 0 : x.solution) ||
                                void 0 === Y
                                  ? void 0
                                  : Y.box) && void 0 !== K
                              ? K
                              : [])
                            ? void 0
                            : _[0]) || !(null == _ ? void 0 : _[1]))
                        )
                          return [
                            2,
                            {
                              isSuccess: !1,
                              isNeedRefresh:
                                (null ===
                                  (J =
                                    null === (X = this.config) || void 0 === X
                                      ? void 0
                                      : X.hcaptchaConfig) || void 0 === J
                                  ? void 0
                                  : J.isAutoRefresh) && !0,
                            },
                          ];
                        (F = 0), (ie.label = 22);
                      case 22:
                        return F < _.length
                          ? [4, A(_[F], _[F + 1], n)]
                          : [3, 26];
                      case 23:
                        return (
                          ie.sent(),
                          [
                            4,
                            (0, e.delay)(
                              Number(
                                null !==
                                  (Q =
                                    null === (Z = this.config) || void 0 === Z
                                      ? void 0
                                      : Z.times) && void 0 !== Q
                                  ? Q
                                  : 0,
                              ) + 500,
                            ),
                          ]
                        );
                      case 24:
                        ie.sent(), (ie.label = 25);
                      case 25:
                        return (F += 2), [3, 22];
                      case 26:
                        return [
                          4,
                          (0, e.delay)(
                            Number(
                              null !==
                                (ee =
                                  null === ($ = this.config) || void 0 === $
                                    ? void 0
                                    : $.times) && void 0 !== ee
                                ? ee
                                : 0,
                            ) + 1e3,
                          ),
                        ];
                      case 27:
                        return (
                          ie.sent(),
                          (j = document.querySelector(".button-submit")),
                          "rgb(85, 85, 85)" ===
                            (null === (te = null == j ? void 0 : j.style) ||
                            void 0 === te
                              ? void 0
                              : te.backgroundColor) &&
                            C({
                              type: "queryIsHcaptchaSuccessForReport",
                              data: { result: !1 },
                            }),
                          null ===
                            (ne = document.querySelector(".display-error")) ||
                            void 0 === ne ||
                            ne.dispatchEvent(
                              new MouseEvent("mousedown", { bubbles: !0 }),
                            ),
                          (null === (re = this.config) || void 0 === re
                            ? void 0
                            : re.isAutoSubmit) &&
                            (null == j || j.click()),
                          [2, { isSuccess: !0 }]
                        );
                      case 28:
                        return (
                          ie.sent(), [2, { isSuccess: !1, isNeedRefresh: !0 }]
                        );
                      case 29:
                        return [2];
                    }
                    var ae;
                  });
                })),
              (this.debounceDoChallenge =
                ((n = this.doChallenge),
                void 0 === (r = 200) && (r = 300),
                function () {
                  for (var t = [], i = 0; i < arguments.length; i++)
                    t[i] = arguments[i];
                  clearTimeout(o), (o = setTimeout(() => n.apply(this, t), r));
                })),
              (this.refreshSudoku = () => {
                var e,
                  t = document.querySelector(".button-submit");
                if (t) null == t || t.click();
                else {
                  var n =
                    null ===
                      (e = document.getElementsByClassName("refresh button")) ||
                    void 0 === e
                      ? void 0
                      : e[0];
                  n && (null == n || n.click());
                }
              }),
              (this.config = t),
              Oe(location.href)) &&
                (t.hcaptcha && this.startSudokuObserver(),
                setInterval(() => {
                  var e,
                    t,
                    n =
                      null === document || void 0 === document
                        ? void 0
                        : document.querySelector(".display-error");
                  "1" !==
                    (null === (e = null == n ? void 0 : n.style) || void 0 === e
                      ? void 0
                      : e.opacity) || this.isSendFailedRecResult
                    ? "0" ===
                        (null === (t = null == n ? void 0 : n.style) ||
                        void 0 === t
                          ? void 0
                          : t.opacity) && (this.isSendFailedRecResult = !1)
                    : (C({
                        type: "queryIsHcaptchaSuccessForReport",
                        data: { result: !1 },
                      }),
                      (this.isSendFailedRecResult = !0));
                }, 200));
            }
            (t.prototype.isOneForThreeChallenge = () => {
              var e = document.querySelector(
                  ".challenge-view .challenge-prompt .prompt-text",
                ),
                t = document.querySelector(
                  ".challenge-view .task-wrapper .task-image",
                ),
                n = document.querySelector(
                  ".challenge-view .task-wrapper .task-answers",
                );
              return !!(e && n && t);
            }),
              (t.prototype.isCanvasChallenge = () => {
                var e,
                  t = document.querySelector(
                    ".challenge-view .challenge-prompt .prompt-text",
                  ),
                  n =
                    null === (e = document.getElementsByTagName("canvas")) ||
                    void 0 === e
                      ? void 0
                      : e[0];
                return !(!t || !n);
              }),
              (t.prototype.createTask = function (t, n, r) {
                return Ce(this, void 0, void 0, function () {
                  var o, i, a;
                  return Re(this, function (s) {
                    switch (s.label) {
                      case 0:
                        if (!this.config) return [2];
                        (i = 0), (s.label = 1);
                      case 1:
                        return i < 3
                          ? [
                              4,
                              (0, e.post)(
                                new URL("createTask", this.config.host).href,
                                t,
                                n,
                                r,
                              ),
                            ]
                          : [3, 5];
                      case 2:
                        return (
                          (o = s.sent()),
                          (a = null == o ? void 0 : o.taskId) &&
                            C({
                              type: "queryInsertHcaptchaResolvedTaskId",
                              data: { taskId: a },
                            }),
                          ["ERROR_SERVICE_UNAVALIABLE"].includes(
                            null == o ? void 0 : o.errorCode,
                          )
                            ? [4, (0, e.delay)(n)]
                            : [2, o]
                        );
                      case 3:
                        s.sent(), (s.label = 4);
                      case 4:
                        return i++, [3, 1];
                      case 5:
                        return [2, o];
                    }
                  });
                });
              });
          })(),
          (e) =>
            /hcaptcha\S*\.com(.*?)frame=challenge/.test(e) ||
            /paycomonline\.net(.*?)hcaptcha(.*?)frame=challenge/.test(e) ||
            /hcaptcha\S*frame=challenge/.test(e)),
        Ee =
          (/hcaptcha\S*\.com(.*?)frame=checkbox/.test(location.href),
          (e, t, n, r) =>
            new (n || (n = Promise))((o, i) => {
              function a(e) {
                try {
                  c(r.next(e));
                } catch (e) {
                  i(e);
                }
              }
              function s(e) {
                try {
                  c(r.throw(e));
                } catch (e) {
                  i(e);
                }
              }
              function c(e) {
                var t;
                e.done
                  ? o(e.value)
                  : ((t = e.value),
                    t instanceof n
                      ? t
                      : new n((e) => {
                          e(t);
                        })).then(a, s);
              }
              c((r = r.apply(e, t || [])).next());
            })),
        Ie = (e, t) => {
          var n,
            r,
            o,
            i,
            a = {
              label: 0,
              sent: () => {
                if (1 & o[0]) throw o[1];
                return o[1];
              },
              trys: [],
              ops: [],
            };
          return (
            (i = { next: s(0), throw: s(1), return: s(2) }),
            "function" == typeof Symbol &&
              (i[Symbol.iterator] = function () {
                return this;
              }),
            i
          );
          function s(i) {
            return (s) =>
              ((i) => {
                if (n) throw new TypeError("Generator is already executing.");
                for (; a; )
                  try {
                    if (
                      ((n = 1),
                      r &&
                        (o =
                          2 & i[0]
                            ? r.return
                            : i[0]
                              ? r.throw || ((o = r.return) && o.call(r), 0)
                              : r.next) &&
                        !(o = o.call(r, i[1])).done)
                    )
                      return o;
                    switch (((r = 0), o && (i = [2 & i[0], o.value]), i[0])) {
                      case 0:
                      case 1:
                        o = i;
                        break;
                      case 4:
                        return a.label++, { value: i[1], done: !1 };
                      case 5:
                        a.label++, (r = i[1]), (i = [0]);
                        continue;
                      case 7:
                        (i = a.ops.pop()), a.trys.pop();
                        continue;
                      default:
                        if (
                          !((o = a.trys),
                          (o = o.length > 0 && o[o.length - 1]) ||
                            (6 !== i[0] && 2 !== i[0]))
                        ) {
                          a = 0;
                          continue;
                        }
                        if (
                          3 === i[0] &&
                          (!o || (i[1] > o[0] && i[1] < o[3]))
                        ) {
                          a.label = i[1];
                          break;
                        }
                        if (6 === i[0] && a.label < o[1]) {
                          (a.label = o[1]), (o = i);
                          break;
                        }
                        if (o && a.label < o[2]) {
                          (a.label = o[2]), a.ops.push(i);
                          break;
                        }
                        o[2] && a.ops.pop(), a.trys.pop();
                        continue;
                    }
                    i = t.call(e, a);
                  } catch (e) {
                    (i = [6, e]), (r = 0);
                  } finally {
                    n = o = 0;
                  }
                if (5 & i[0]) throw i[1];
                return { value: i[0] ? i[1] : void 0, done: !0 };
              })([i, s]);
          }
        },
        Le = () => {
          var e = document.getElementsByTagName("iframe");
          return !!Array.from(e)
            .filter((e) => Oe(e.src))
            .filter((e) => {
              var t,
                n =
                  null === (t = null == e ? void 0 : e.parentElement) ||
                  void 0 === t
                    ? void 0
                    : t.parentElement;
              return (
                "0" !== (null == n ? void 0 : n.style.opacity) ||
                "hidden" !== (null == n ? void 0 : n.style.visibility)
              );
            }).length;
        };
      Ee(void 0, void 0, void 0, function () {
        var t, n;
        return Ie(this, (r) => {
          switch (r.label) {
            case 0:
              return [4, (0, e.getconfig)()];
            case 1:
              return (
                (t = r.sent()),
                (null === (n = t.recaptchaConfig) || void 0 === n
                  ? void 0
                  : n.isOpen) && new o(t),
                t.hcaptcha && new s(t),
                window.addEventListener("message", (n) => {
                  var r = n.data;
                  return Ee(void 0, void 0, void 0, function () {
                    var n, o, i, a, s, c, u, l, f, d, h, v, p, g, m, y, b;
                    return Ie(this, (w) => {
                      switch (w.label) {
                        case 0:
                          return (
                            (n =
                              null !==
                                (h =
                                  null === (d = null == r ? void 0 : r.data) ||
                                  void 0 === d
                                    ? void 0
                                    : d.captchaType) && void 0 !== h
                                ? h
                                : ""),
                            ["hcaptcha", "recaptcha", "funcaptcha"].includes(
                              n,
                            ) &&
                              "jsControl" === r.type &&
                              R({
                                config: t,
                                target: "child",
                                type: r.type,
                                data: r,
                              }),
                            "queryJsControlFlag" === r.type &&
                              "yesCaptcha" === r.crx &&
                              chrome.storage.local.get(["config"], (e) => {
                                var n,
                                  r,
                                  o =
                                    null !==
                                      (r =
                                        null ===
                                          (n = null == e ? void 0 : e.config) ||
                                        void 0 === n
                                          ? void 0
                                          : n.jsControlObjectName) &&
                                    void 0 !== r
                                      ? r
                                      : "yesCaptcha";
                                R({
                                  config: t,
                                  target: "self",
                                  data: { result: o },
                                  type: "queryJsControlFlagAnswer",
                                });
                              }),
                            "yesCaptchaGetConfig" === r.type &&
                              window.postMessage({
                                type: "yesCaptchaGetConfigResponse",
                                config: t,
                              }),
                            [
                              "yesCaptchaRecaptchaV3ProtocolCreateTask",
                              "yesCaptchaRecaptchaV2ProtocolCreateTask",
                            ].includes(r.type)
                              ? ((o = t.clientKey),
                                (i = void 0),
                                "yesCaptchaRecaptchaV3ProtocolCreateTask" ===
                                  r.type &&
                                  (i =
                                    null !==
                                      (p =
                                        null === (v = t.recaptchaConfig) ||
                                        void 0 === v
                                          ? void 0
                                          : v.V3TaskType) && void 0 !== p
                                      ? p
                                      : "RecaptchaV3TaskProxylessM1S7"),
                                "yesCaptchaRecaptchaV2ProtocolCreateTask" ===
                                  r.type &&
                                  (i =
                                    null !==
                                      (m =
                                        null === (g = t.recaptchaConfig) ||
                                        void 0 === g
                                          ? void 0
                                          : g.V2TaskType) && void 0 !== m
                                      ? m
                                      : "RecaptchaV2TaskProxyless"),
                                ((a =
                                  null !== (y = null == r ? void 0 : r.data) &&
                                  void 0 !== y
                                    ? y
                                    : { task: {} }).clientKey = o),
                                (a.task.type = i),
                                [
                                  4,
                                  (0, e.post)(
                                    new URL("createTask", t.host).href,
                                    a,
                                    0,
                                    3,
                                  ),
                                ])
                              : [3, 7]
                          );
                        case 1:
                          if ((s = w.sent()).errorId)
                            return console.log("request error"), [2];
                          (c = s.taskId), (u = 0), (w.label = 2);
                        case 2:
                          return u < 20
                            ? [
                                4,
                                (0, e.post)(
                                  new URL("getTaskResult", t.host).href,
                                  { clientKey: o, taskId: c },
                                ),
                              ]
                            : [3, 6];
                        case 3:
                          return (
                            (l = w.sent()),
                            (f =
                              null === (b = null == l ? void 0 : l.solution) ||
                              void 0 === b
                                ? void 0
                                : b.gRecaptchaResponse)
                              ? (window.postMessage({
                                  type: "yesCaptchaRecaptchaProtocolCreateTaskResponse",
                                  gRecaptchaResponse: f,
                                }),
                                [3, 6])
                              : [4, (0, e.delay)(2e3)]
                          );
                        case 4:
                          w.sent(), (w.label = 5);
                        case 5:
                          return u++, [3, 2];
                        case 6:
                          window.postMessage({
                            type: "yesCaptchaRecaptchaProtocolCreateTaskResponse",
                            gRecaptchaResponse: "fail",
                          }),
                            (w.label = 7);
                        case 7:
                          return [2];
                      }
                    });
                  });
                }),
                chrome.runtime.onMessage.addListener((e) => {
                  var n,
                    r = null == e ? void 0 : e.type;
                  if ("queryHcaptchaChallengeIframeRect" === r) {
                    var o = Array.from(document.getElementsByTagName("Iframe"))
                      .filter((e) => Oe(e.src))
                      .map((e) => ({
                        src: e.src,
                        result: {
                          DOMRect:
                            null == e ? void 0 : e.getBoundingClientRect(),
                          topClientWidth:
                            window.document.documentElement.clientWidth,
                        },
                      }));
                    o.length &&
                      Le() &&
                      C({
                        type: "responseHcaptchaChallengeIframeRect",
                        data: { resultList: o },
                      });
                  }
                  if ("queryIsHcaptchaChallengeFrameInContent" === r) {
                    var i = Le();
                    i &&
                      C({
                        type: "responseIsHcaptchaChallengeFrameInContent",
                        data: { result: i },
                      });
                  }
                  if ("queryIsHcaptchaInvisibleSuccess" === r) {
                    var a = Array.from(
                      document.getElementsByTagName("Iframe"),
                    ).find((e) =>
                      /hcaptcha\S*\.com(.*?)frame=checkbox-invisible/.test(
                        e.src,
                      ),
                    );
                    if (a) {
                      var s = !!a.getAttribute("data-hcaptcha-response");
                      s &&
                        C({
                          type: "responseIsHcaptchaInvisibleSuccess",
                          data: { result: s },
                        });
                    }
                  }
                  if ("queryIsRecaptchaInNexonPage" === r) {
                    var c =
                      /nexon\.com/.test(location.href) ||
                      /nintendo\.com/.test(location.href) ||
                      /www\.carousell\.com/.test(location.href);
                    C({
                      data: { result: c },
                      type: "responseIsRecaptchaInNexonPage",
                    });
                  }
                  if ("queryIsRecaptchaCheckboxVisible" === r) {
                    var u =
                      null === (n = null == t ? void 0 : t.recaptchaConfig) ||
                      void 0 === n
                        ? void 0
                        : n.isAdaptInvisible;
                    if (
                      -1 ===
                        [
                          /virginmedia\.ie/,
                          /myextranet\.bwg\.ie/,
                          /vodafone\.ie/,
                        ].findIndex((e) => e.test(location.href)) &&
                      !u
                    )
                      return C({
                        type: "responseIsRecaptchaCheckboxVisible",
                        data: { result: !0 },
                      });
                    var l = document.getElementsByTagName("IFRAME");
                    (null ==
                    (o = Array.from(l)
                      .filter((e) =>
                        /\/recaptcha\/(.*?)\/anchor\?/.test(
                          null == e ? void 0 : e.src,
                        ),
                      )
                      .map((e) => {
                        var t = T(e);
                        return { src: e.src, result: t };
                      }))
                      ? void 0
                      : o.length) &&
                      C({
                        type: "responseIsRecaptchaCheckboxVisible",
                        data: { result: o },
                      });
                  }
                  "queryTextCaptchaChallengeIframeRect" === r &&
                    (o = Array.from(
                      document.getElementsByTagName("Iframe"),
                    ).map((e) => ({
                      src: e.src,
                      result: {
                        DOMRect: null == e ? void 0 : e.getBoundingClientRect(),
                        topClientWidth:
                          window.document.documentElement.clientWidth,
                      },
                    }))).length &&
                    C({
                      type: "responseTextCaptchaChallengeIframeRect",
                      data: { result: o },
                    });
                }),
                [2]
              );
          }
        });
      });
    })();
})();
