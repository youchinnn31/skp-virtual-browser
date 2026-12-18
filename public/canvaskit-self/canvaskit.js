var CanvasKitInit = (() => {
  var _scriptName =
    typeof document != "undefined" ? document.currentScript?.src : undefined;
  if (typeof __filename != "undefined") _scriptName = _scriptName || __filename;
  return async function (moduleArg = {}) {
    var moduleRtn;

    var K = moduleArg,
      aa,
      ba,
      ca = new Promise((a, d) => {
        aa = a;
        ba = d;
      }),
      da = "object" == typeof window,
      ha = "undefined" != typeof WorkerGlobalScope,
      la =
        "object" == typeof process &&
        "object" == typeof process.versions &&
        "string" == typeof process.versions.node &&
        "renderer" != process.type;
    (function (a) {
      a.Ja = a.Ja || [];
      a.Ja.push(function () {
        a.MakeSWCanvasSurface = function (d) {
          var h = d,
            k =
              "undefined" !== typeof OffscreenCanvas &&
              h instanceof OffscreenCanvas;
          if (!(
            ("undefined" !== typeof HTMLCanvasElement &&
              h instanceof HTMLCanvasElement) ||
            k ||
            ((h = document.getElementById(d)), h)
          ))
            throw "Canvas with id " + d + " was not found";
          if ((d = a.MakeSurface(h.width, h.height))) d.za = h;
          return d;
        };
        a.MakeCanvasSurface || (a.MakeCanvasSurface = a.MakeSWCanvasSurface);
        a.MakeSurface = function (d, h) {
          var k = {
              width: d,
              height: h,
              colorType: a.ColorType.RGBA_8888,
              alphaType: a.AlphaType.Unpremul,
              colorSpace: a.ColorSpace.SRGB,
            },
            n = d * h * 4,
            t = a._malloc(n);
          if ((k = a.Surface._makeRasterDirect(k, t, 4 * d)))
            ((k.za = null),
              (k.Xb = d),
              (k.Sb = h),
              (k.Vb = n),
              (k.Db = t),
              k.getCanvas().clear(a.TRANSPARENT));
          return k;
        };
        a.MakeRasterDirectSurface = function (d, h, k) {
          return a.Surface._makeRasterDirect(d, h.byteOffset, k);
        };
        a.Surface.prototype.flush = function (d) {
          this._flush();
          if (this.za) {
            var h = new Uint8ClampedArray(a.HEAPU8.buffer, this.Db, this.Vb);
            h = new ImageData(h, this.Xb, this.Sb);
            d
              ? this.za
                  .getContext("2d")
                  .putImageData(h, 0, 0, d[0], d[1], d[2] - d[0], d[3] - d[1])
              : this.za.getContext("2d").putImageData(h, 0, 0);
          }
        };
        a.Surface.prototype.dispose = function () {
          this.Db && a._free(this.Db);
          this.delete();
        };
        a.sc = a.sc || function () {};
        a.Gb =
          a.Gb ||
          function () {
            return null;
          };
      });
    })(K);
    (function (a) {
      function d(c, b, e, g, m) {
        for (var q = 0; q < c.length; q++)
          b[q * e + ((q * m + g + e) % e)] = c[q];
        return b;
      }
      function h(c) {
        for (var b = c * c, e = Array(b); b--;)
          e[b] = 0 === b % (c + 1) ? 1 : 0;
        return e;
      }
      function k(c) {
        return c ? c.constructor === Float32Array && 4 === c.length : !1;
      }
      function n(c) {
        return (
          ((v(255 * c[3]) << 24) |
            (v(255 * c[0]) << 16) |
            (v(255 * c[1]) << 8) |
            (v(255 * c[2]) << 0)) >>>
          0
        );
      }
      function t(c) {
        if (c && c._ck) return c;
        if (c instanceof Float32Array) {
          for (
            var b = Math.floor(c.length / 4), e = new Uint32Array(b), g = 0;
            g < b;
            g++
          )
            e[g] = n(c.slice(4 * g, 4 * (g + 1)));
          return e;
        }
        if (c instanceof Uint32Array) return c;
        if (c instanceof Array && c[0] instanceof Float32Array) return c.map(n);
      }
      function x(c) {
        if (void 0 === c) return 1;
        var b = parseFloat(c);
        return c && -1 !== c.indexOf("%") ? b / 100 : b;
      }
      function v(c) {
        return Math.round(Math.max(0, Math.min(c || 0, 255)));
      }
      function y(c, b) {
        (b && b._ck) || a._free(c);
      }
      function u(c, b, e) {
        if (!c || !c.length) return V;
        if (c && c._ck) return c.byteOffset;
        var g = a[b].BYTES_PER_ELEMENT;
        e ||= a._malloc(c.length * g);
        a[b].set(c, e / g);
        return e;
      }
      function D(c) {
        var b = { Ta: V, count: c.length, colorType: a.ColorType.RGBA_F32 };
        if (c instanceof Float32Array)
          ((b.Ta = u(c, "HEAPF32")), (b.count = c.length / 4));
        else if (c instanceof Uint32Array)
          ((b.Ta = u(c, "HEAPU32")), (b.colorType = a.ColorType.RGBA_8888));
        else if (c instanceof Array) {
          if (c && c.length) {
            for (
              var e = a._malloc(16 * c.length), g = 0, m = e / 4, q = 0;
              q < c.length;
              q++
            )
              for (var z = 0; 4 > z; z++) ((a.HEAPF32[m + g] = c[q][z]), g++);
            c = e;
          } else c = V;
          b.Ta = c;
        } else
          throw (
            "Invalid argument to copyFlexibleColorArray, Not a color array " +
            typeof c
          );
        return b;
      }
      function E(c) {
        if (!c) return V;
        var b = nb.toTypedArray();
        if (c.length) {
          if (6 === c.length || 9 === c.length)
            return (
              u(c, "HEAPF32", ja),
              6 === c.length && a.HEAPF32.set(pc, 6 + ja / 4),
              ja
            );
          if (16 === c.length)
            return (
              (b[0] = c[0]),
              (b[1] = c[1]),
              (b[2] = c[3]),
              (b[3] = c[4]),
              (b[4] = c[5]),
              (b[5] = c[7]),
              (b[6] = c[12]),
              (b[7] = c[13]),
              (b[8] = c[15]),
              ja
            );
          throw "invalid matrix size";
        }
        if (void 0 === c.m11) throw "invalid matrix argument";
        b[0] = c.m11;
        b[1] = c.m21;
        b[2] = c.m41;
        b[3] = c.m12;
        b[4] = c.m22;
        b[5] = c.m42;
        b[6] = c.m14;
        b[7] = c.m24;
        b[8] = c.m44;
        return ja;
      }
      function I(c) {
        if (!c) return V;
        var b = ob.toTypedArray();
        if (c.length) {
          if (16 !== c.length && 6 !== c.length && 9 !== c.length)
            throw "invalid matrix size";
          if (16 === c.length) return u(c, "HEAPF32", Ga);
          b.fill(0);
          b[0] = c[0];
          b[1] = c[1];
          b[3] = c[2];
          b[4] = c[3];
          b[5] = c[4];
          b[7] = c[5];
          b[10] = 1;
          b[12] = c[6];
          b[13] = c[7];
          b[15] = c[8];
          6 === c.length && ((b[12] = 0), (b[13] = 0), (b[15] = 1));
          return Ga;
        }
        if (void 0 === c.m11) throw "invalid matrix argument";
        b[0] = c.m11;
        b[1] = c.m21;
        b[2] = c.m31;
        b[3] = c.m41;
        b[4] = c.m12;
        b[5] = c.m22;
        b[6] = c.m32;
        b[7] = c.m42;
        b[8] = c.m13;
        b[9] = c.m23;
        b[10] = c.m33;
        b[11] = c.m43;
        b[12] = c.m14;
        b[13] = c.m24;
        b[14] = c.m34;
        b[15] = c.m44;
        return Ga;
      }
      function Q(c, b) {
        return u(c, "HEAPF32", b || Ba);
      }
      function R(c, b, e, g) {
        var m = pb.toTypedArray();
        m[0] = c;
        m[1] = b;
        m[2] = e;
        m[3] = g;
        return Ba;
      }
      function S(c) {
        for (var b = new Float32Array(4), e = 0; 4 > e; e++)
          b[e] = a.HEAPF32[c / 4 + e];
        return b;
      }
      function J(c, b) {
        return u(c, "HEAPF32", b || W);
      }
      function ka(c, b) {
        return u(c, "HEAPF32", b || qb);
      }
      function Z() {
        for (var c = 0, b = 0; b < arguments.length - 1; b += 2)
          c += arguments[b] * arguments[b + 1];
        return c;
      }
      function wa(c, b, e) {
        for (var g = Array(c.length), m = 0; m < e; m++)
          for (var q = 0; q < e; q++) {
            for (var z = 0, C = 0; C < e; C++) z += c[e * m + C] * b[e * C + q];
            g[m * e + q] = z;
          }
        return g;
      }
      function Ha(c, b) {
        for (var e = wa(b[0], b[1], c), g = 2; g < b.length;)
          ((e = wa(e, b[g], c)), g++);
        return e;
      }
      a.Color = function (c, b, e, g) {
        void 0 === g && (g = 1);
        return a.Color4f(v(c) / 255, v(b) / 255, v(e) / 255, g);
      };
      a.ColorAsInt = function (c, b, e, g) {
        void 0 === g && (g = 255);
        return (
          ((v(g) << 24) |
            (v(c) << 16) |
            (v(b) << 8) |
            ((v(e) << 0) & 268435455)) >>>
          0
        );
      };
      a.Color4f = function (c, b, e, g) {
        void 0 === g && (g = 1);
        return Float32Array.of(c, b, e, g);
      };
      Object.defineProperty(a, "TRANSPARENT", {
        get: function () {
          return a.Color4f(0, 0, 0, 0);
        },
      });
      Object.defineProperty(a, "BLACK", {
        get: function () {
          return a.Color4f(0, 0, 0, 1);
        },
      });
      Object.defineProperty(a, "WHITE", {
        get: function () {
          return a.Color4f(1, 1, 1, 1);
        },
      });
      Object.defineProperty(a, "RED", {
        get: function () {
          return a.Color4f(1, 0, 0, 1);
        },
      });
      Object.defineProperty(a, "GREEN", {
        get: function () {
          return a.Color4f(0, 1, 0, 1);
        },
      });
      Object.defineProperty(a, "BLUE", {
        get: function () {
          return a.Color4f(0, 0, 1, 1);
        },
      });
      Object.defineProperty(a, "YELLOW", {
        get: function () {
          return a.Color4f(1, 1, 0, 1);
        },
      });
      Object.defineProperty(a, "CYAN", {
        get: function () {
          return a.Color4f(0, 1, 1, 1);
        },
      });
      Object.defineProperty(a, "MAGENTA", {
        get: function () {
          return a.Color4f(1, 0, 1, 1);
        },
      });
      a.getColorComponents = function (c) {
        return [
          Math.floor(255 * c[0]),
          Math.floor(255 * c[1]),
          Math.floor(255 * c[2]),
          c[3],
        ];
      };
      a.parseColorString = function (c, b) {
        c = c.toLowerCase();
        if (c.startsWith("#")) {
          b = 255;
          switch (c.length) {
            case 9:
              b = parseInt(c.slice(7, 9), 16);
            case 7:
              var e = parseInt(c.slice(1, 3), 16);
              var g = parseInt(c.slice(3, 5), 16);
              var m = parseInt(c.slice(5, 7), 16);
              break;
            case 5:
              b = 17 * parseInt(c.slice(4, 5), 16);
            case 4:
              ((e = 17 * parseInt(c.slice(1, 2), 16)),
                (g = 17 * parseInt(c.slice(2, 3), 16)),
                (m = 17 * parseInt(c.slice(3, 4), 16)));
          }
          return a.Color(e, g, m, b / 255);
        }
        return c.startsWith("rgba")
          ? ((c = c.slice(5, -1)),
            (c = c.split(",")),
            a.Color(+c[0], +c[1], +c[2], x(c[3])))
          : c.startsWith("rgb")
            ? ((c = c.slice(4, -1)),
              (c = c.split(",")),
              a.Color(+c[0], +c[1], +c[2], x(c[3])))
            : c.startsWith("gray(") ||
                c.startsWith("hsl") ||
                !b ||
                ((c = b[c]), void 0 === c)
              ? a.BLACK
              : c;
      };
      a.multiplyByAlpha = function (c, b) {
        c = c.slice();
        c[3] = Math.max(0, Math.min(c[3] * b, 1));
        return c;
      };
      a.Malloc = function (c, b) {
        var e = a._malloc(b * c.BYTES_PER_ELEMENT);
        return {
          _ck: !0,
          length: b,
          byteOffset: e,
          cb: null,
          subarray: function (g, m) {
            g = this.toTypedArray().subarray(g, m);
            g._ck = !0;
            return g;
          },
          toTypedArray: function () {
            if (this.cb && this.cb.length) return this.cb;
            this.cb = new c(a.HEAPU8.buffer, e, b);
            this.cb._ck = !0;
            return this.cb;
          },
        };
      };
      a.Free = function (c) {
        a._free(c.byteOffset);
        c.byteOffset = V;
        c.toTypedArray = null;
        c.cb = null;
      };
      var ja = V,
        nb,
        Ga = V,
        ob,
        Ba = V,
        pb,
        ia,
        W = V,
        Jb,
        xa = V,
        Kb,
        rb = V,
        Lb,
        sb = V,
        Ua,
        La = V,
        Mb,
        qb = V,
        Nb,
        Ob = V,
        pc = Float32Array.of(0, 0, 1),
        V = 0;
      a.Rb = function (c) {
        return c.naturalWidth || c.videoWidth || c.displayWidth || c.width;
      };
      a.Qb = function (c) {
        return c.naturalHeight || c.videoHeight || c.displayHeight || c.height;
      };
      a.onRuntimeInitialized = function () {
        function c(b, e, g, m, q, z, C) {
          z ||
            ((z = 4 * m.width),
            m.colorType === a.ColorType.RGBA_F16
              ? (z *= 2)
              : m.colorType === a.ColorType.RGBA_F32 && (z *= 4));
          var H = z * m.height;
          var G = q ? q.byteOffset : a._malloc(H);
          if (
            C ? !b._readPixels(m, G, z, e, g, C) : !b._readPixels(m, G, z, e, g)
          )
            return (q || a._free(G), null);
          if (q) return q.toTypedArray();
          switch (m.colorType) {
            case a.ColorType.RGBA_8888:
            case a.ColorType.RGBA_F16:
              b = new Uint8Array(a.HEAPU8.buffer, G, H).slice();
              break;
            case a.ColorType.RGBA_F32:
              b = new Float32Array(a.HEAPU8.buffer, G, H).slice();
              break;
            default:
              return null;
          }
          a._free(G);
          return b;
        }
        pb = a.Malloc(Float32Array, 4);
        Ba = pb.byteOffset;
        ob = a.Malloc(Float32Array, 16);
        Ga = ob.byteOffset;
        nb = a.Malloc(Float32Array, 9);
        ja = nb.byteOffset;
        Mb = a.Malloc(Float32Array, 12);
        qb = Mb.byteOffset;
        Nb = a.Malloc(Float32Array, 12);
        Ob = Nb.byteOffset;
        ia = a.Malloc(Float32Array, 4);
        W = ia.byteOffset;
        Jb = a.Malloc(Float32Array, 4);
        xa = Jb.byteOffset;
        Kb = a.Malloc(Float32Array, 3);
        rb = Kb.byteOffset;
        Lb = a.Malloc(Float32Array, 3);
        sb = Lb.byteOffset;
        Ua = a.Malloc(Int32Array, 4);
        La = Ua.byteOffset;
        a.ColorSpace.SRGB = a.ColorSpace._MakeSRGB();
        a.ColorSpace.DISPLAY_P3 = a.ColorSpace._MakeDisplayP3();
        a.ColorSpace.ADOBE_RGB = a.ColorSpace._MakeAdobeRGB();
        a.GlyphRunFlags = { IsWhiteSpace: a._GlyphRunFlags_isWhiteSpace };
        a.Path.MakeFromCmds = function (b) {
          var e = u(b, "HEAPF32"),
            g = a.Path._MakeFromCmds(e, b.length);
          y(e, b);
          return g;
        };
        a.Path.MakeFromVerbsPointsWeights = function (b, e, g) {
          var m = u(b, "HEAPU8"),
            q = u(e, "HEAPF32"),
            z = u(g, "HEAPF32"),
            C = a.Path._MakeFromVerbsPointsWeights(
              m,
              b.length,
              q,
              e.length / 2,
              z,
              (g && g.length) || 0,
            );
          y(m, b);
          y(q, e);
          y(z, g);
          return C;
        };
        a.PathBuilder.prototype.addArc = function (b, e, g) {
          b = J(b);
          this._addArc(b, e, g);
          return this;
        };
        a.PathBuilder.prototype.addCircle = function (b, e, g, m) {
          this._addCircle(b, e, g, !!m);
          return this;
        };
        a.PathBuilder.prototype.addOval = function (b, e, g) {
          void 0 === g && (g = 1);
          b = J(b);
          this._addOval(b, !!e, g);
          return this;
        };
        a.PathBuilder.prototype.addPath = function () {
          var b = Array.prototype.slice.call(arguments),
            e = b[0],
            g = !1;
          "boolean" === typeof b[b.length - 1] && (g = b.pop());
          if (1 === b.length) this._addPath(e, 1, 0, 0, 0, 1, 0, 0, 0, 1, g);
          else if (2 === b.length)
            ((b = b[1]),
              this._addPath(
                e,
                b[0],
                b[1],
                b[2],
                b[3],
                b[4],
                b[5],
                b[6] || 0,
                b[7] || 0,
                b[8] || 1,
                g,
              ));
          else if (7 === b.length || 10 === b.length)
            this._addPath(
              e,
              b[1],
              b[2],
              b[3],
              b[4],
              b[5],
              b[6],
              b[7] || 0,
              b[8] || 0,
              b[9] || 1,
              g,
            );
          else return null;
          return this;
        };
        a.PathBuilder.prototype.addPolygon = function (b, e) {
          var g = u(b, "HEAPF32");
          this._addPolygon(g, b.length / 2, e);
          y(g, b);
          return this;
        };
        a.PathBuilder.prototype.addRect = function (b, e) {
          b = J(b);
          this._addRect(b, !!e);
          return this;
        };
        a.PathBuilder.prototype.addRRect = function (b, e) {
          b = ka(b);
          this._addRRect(b, !!e);
          return this;
        };
        a.PathBuilder.prototype.addVerbsPointsWeights = function (b, e, g) {
          var m = u(b, "HEAPU8"),
            q = u(e, "HEAPF32"),
            z = u(g, "HEAPF32");
          this._addVerbsPointsWeights(
            m,
            b.length,
            q,
            e.length / 2,
            z,
            (g && g.length) || 0,
          );
          y(m, b);
          y(q, e);
          y(z, g);
          return this;
        };
        a.PathBuilder.prototype.arc = function (b, e, g, m, q, z) {
          b = a.LTRBRect(b - g, e - g, b + g, e + g);
          q = ((q - m) / Math.PI) * 180 - 360 * !!z;
          m = new a.PathBuilder()
            .addArc(b, (m / Math.PI) * 180, q)
            .detachAndDelete();
          this.addPath(m, !0);
          m.delete();
          return this;
        };
        a.PathBuilder.prototype.arcToOval = function (b, e, g, m) {
          b = J(b);
          this._arcToOval(b, e, g, m);
          return this;
        };
        a.PathBuilder.prototype.arcToRotated = function (b, e, g, m, q, z, C) {
          this._arcToRotated(b, e, g, !!m, !!q, z, C);
          return this;
        };
        a.PathBuilder.prototype.arcToTangent = function (b, e, g, m, q) {
          this._arcToTangent(b, e, g, m, q);
          return this;
        };
        a.PathBuilder.prototype.close = function () {
          this._close();
          return this;
        };
        a.PathBuilder.prototype.conicTo = function (b, e, g, m, q) {
          this._conicTo(b, e, g, m, q);
          return this;
        };
        a.Path.prototype.computeTightBounds = function (b) {
          this._computeTightBounds(W);
          var e = ia.toTypedArray();
          return b ? (b.set(e), b) : e.slice();
        };
        a.PathBuilder.prototype.cubicTo = function (b, e, g, m, q, z) {
          this._cubicTo(b, e, g, m, q, z);
          return this;
        };
        a.PathBuilder.prototype.detachAndDelete = function () {
          var b = this.detach();
          this.delete();
          return b;
        };
        a.Path.prototype.getBounds = function (b) {
          this._getBounds(W);
          var e = ia.toTypedArray();
          return b ? (b.set(e), b) : e.slice();
        };
        a.PathBuilder.prototype.getBounds = function (b) {
          this._getBounds(W);
          var e = ia.toTypedArray();
          return b ? (b.set(e), b) : e.slice();
        };
        a.PathBuilder.prototype.lineTo = function (b, e) {
          this._lineTo(b, e);
          return this;
        };
        a.PathBuilder.prototype.moveTo = function (b, e) {
          this._moveTo(b, e);
          return this;
        };
        a.PathBuilder.prototype.offset = function (b, e) {
          this._transform(1, 0, b, 0, 1, e, 0, 0, 1);
          return this;
        };
        a.PathBuilder.prototype.quadTo = function (b, e, g, m) {
          this._quadTo(b, e, g, m);
          return this;
        };
        a.PathBuilder.prototype.rArcTo = function (b, e, g, m, q, z, C) {
          this._rArcTo(b, e, g, m, q, z, C);
          return this;
        };
        a.PathBuilder.prototype.rConicTo = function (b, e, g, m, q) {
          this._rConicTo(b, e, g, m, q);
          return this;
        };
        a.PathBuilder.prototype.rCubicTo = function (b, e, g, m, q, z) {
          this._rCubicTo(b, e, g, m, q, z);
          return this;
        };
        a.PathBuilder.prototype.rLineTo = function (b, e) {
          this._rLineTo(b, e);
          return this;
        };
        a.PathBuilder.prototype.rMoveTo = function (b, e) {
          this._rMoveTo(b, e);
          return this;
        };
        a.PathBuilder.prototype.rQuadTo = function (b, e, g, m) {
          this._rQuadTo(b, e, g, m);
          return this;
        };
        a.PathBuilder.prototype.setFillType = function (b) {
          this._setFillType(b);
          return this;
        };
        a.Path.prototype.makeStroked = function (b) {
          b = b || {};
          b.width = b.width || 1;
          b.miter_limit = b.miter_limit || 4;
          b.cap = b.cap || a.StrokeCap.Butt;
          b.join = b.join || a.StrokeJoin.Miter;
          b.precision = b.precision || 1;
          return this._makeStroked(b);
        };
        a.PathBuilder.prototype.transform = function () {
          if (1 === arguments.length) {
            var b = arguments[0];
            this._transform(
              b[0],
              b[1],
              b[2],
              b[3],
              b[4],
              b[5],
              b[6] || 0,
              b[7] || 0,
              b[8] || 1,
            );
          } else if (6 === arguments.length || 9 === arguments.length)
            ((b = arguments),
              this._transform(
                b[0],
                b[1],
                b[2],
                b[3],
                b[4],
                b[5],
                b[6] || 0,
                b[7] || 0,
                b[8] || 1,
              ));
          else
            throw (
              "transform expected to take 1 or 9 arguments. Got " +
              arguments.length
            );
          return this;
        };
        a.Path.prototype.makeTrimmed = function (b, e, g) {
          return this._makeTrimmed(b, e, !!g);
        };
        a.Image.prototype.encodeToBytes = function (b, e) {
          var g = a.Gb();
          b = b || a.ImageFormat.PNG;
          e = e || 100;
          return g ? this._encodeToBytes(b, e, g) : this._encodeToBytes(b, e);
        };
        a.Image.prototype.makeShaderCubic = function (b, e, g, m, q) {
          q = E(q);
          return this._makeShaderCubic(b, e, g, m, q);
        };
        a.Image.prototype.makeShaderOptions = function (b, e, g, m, q) {
          q = E(q);
          return this._makeShaderOptions(b, e, g, m, q);
        };
        a.Image.prototype.readPixels = function (b, e, g, m, q) {
          return c(this, b, e, g, m, q, a.Gb());
        };
        a.Canvas.prototype.clear = function (b) {
          b = Q(b);
          this._clear(b);
        };
        a.Canvas.prototype.clipRRect = function (b, e, g) {
          b = ka(b);
          this._clipRRect(b, e, g);
        };
        a.Canvas.prototype.clipRect = function (b, e, g) {
          b = J(b);
          this._clipRect(b, e, g);
        };
        a.Canvas.prototype.concat = function (b) {
          b = I(b);
          this._concat(b);
        };
        a.Canvas.prototype.drawArc = function (b, e, g, m, q) {
          b = J(b);
          this._drawArc(b, e, g, m, q);
        };
        a.Canvas.prototype.drawAtlas = function (b, e, g, m, q, z, C) {
          if (b && m && e && g && e.length === g.length) {
            q || (q = a.BlendMode.SrcOver);
            var H = u(e, "HEAPF32"),
              G = u(g, "HEAPF32"),
              M = g.length / 4,
              N = u(t(z), "HEAPU32");
            if (C && "B" in C && "C" in C)
              this._drawAtlasCubic(b, G, H, N, M, q, C.B, C.C, m);
            else {
              let X = a.FilterMode.Linear,
                ea = a.MipmapMode.None;
              C && ((X = C.filter), "mipmap" in C && (ea = C.mipmap));
              this._drawAtlasOptions(b, G, H, N, M, q, X, ea, m);
            }
            y(H, e);
            y(G, g);
            y(N, z);
          }
        };
        a.Canvas.prototype.drawCircle = function (b, e, g, m) {
          this._drawCircle(b, e, g, m);
        };
        a.Canvas.prototype.drawColor = function (b, e) {
          b = Q(b);
          void 0 !== e ? this._drawColor(b, e) : this._drawColor(b);
        };
        a.Canvas.prototype.drawColorInt = function (b, e) {
          this._drawColorInt(b, e || a.BlendMode.SrcOver);
        };
        a.Canvas.prototype.drawColorComponents = function (b, e, g, m, q) {
          b = R(b, e, g, m);
          void 0 !== q ? this._drawColor(b, q) : this._drawColor(b);
        };
        a.Canvas.prototype.drawDRRect = function (b, e, g) {
          b = ka(b, qb);
          e = ka(e, Ob);
          this._drawDRRect(b, e, g);
        };
        a.Canvas.prototype.drawImage = function (b, e, g, m) {
          this._drawImage(b, e, g, m || null);
        };
        a.Canvas.prototype.drawImageCubic = function (b, e, g, m, q, z) {
          this._drawImageCubic(b, e, g, m, q, z || null);
        };
        a.Canvas.prototype.drawImageOptions = function (b, e, g, m, q, z) {
          this._drawImageOptions(b, e, g, m, q, z || null);
        };
        a.Canvas.prototype.drawImageNine = function (b, e, g, m, q) {
          e = u(e, "HEAP32", La);
          g = J(g);
          this._drawImageNine(b, e, g, m, q || null);
        };
        a.Canvas.prototype.drawImageRect = function (b, e, g, m, q) {
          J(e, W);
          J(g, xa);
          this._drawImageRect(b, W, xa, m, !!q);
        };
        a.Canvas.prototype.drawImageRectCubic = function (b, e, g, m, q, z) {
          J(e, W);
          J(g, xa);
          this._drawImageRectCubic(b, W, xa, m, q, z || null);
        };
        a.Canvas.prototype.drawImageRectOptions = function (b, e, g, m, q, z) {
          J(e, W);
          J(g, xa);
          this._drawImageRectOptions(b, W, xa, m, q, z || null);
        };
        a.Canvas.prototype.drawLine = function (b, e, g, m, q) {
          this._drawLine(b, e, g, m, q);
        };
        a.Canvas.prototype.drawOval = function (b, e) {
          b = J(b);
          this._drawOval(b, e);
        };
        a.Canvas.prototype.drawPaint = function (b) {
          this._drawPaint(b);
        };
        a.Canvas.prototype.drawParagraph = function (b, e, g) {
          this._drawParagraph(b, e, g);
        };
        a.Canvas.prototype.drawPatch = function (b, e, g, m, q) {
          if (24 > b.length) throw "Need 12 cubic points";
          if (e && 4 > e.length) throw "Need 4 colors";
          if (g && 8 > g.length) throw "Need 4 shader coordinates";
          const z = u(b, "HEAPF32"),
            C = e ? u(t(e), "HEAPU32") : V,
            H = g ? u(g, "HEAPF32") : V;
          m || (m = a.BlendMode.Modulate);
          this._drawPatch(z, C, H, m, q);
          y(H, g);
          y(C, e);
          y(z, b);
        };
        a.Canvas.prototype.drawPath = function (b, e) {
          this._drawPath(b, e);
        };
        a.Canvas.prototype.drawPicture = function (b) {
          this._drawPicture(b);
        };
        a.Canvas.prototype.drawPoints = function (b, e, g) {
          var m = u(e, "HEAPF32");
          this._drawPoints(b, m, e.length / 2, g);
          y(m, e);
        };
        a.Canvas.prototype.drawRRect = function (b, e) {
          b = ka(b);
          this._drawRRect(b, e);
        };
        a.Canvas.prototype.drawRect = function (b, e) {
          b = J(b);
          this._drawRect(b, e);
        };
        a.Canvas.prototype.drawRect4f = function (b, e, g, m, q) {
          this._drawRect4f(b, e, g, m, q);
        };
        a.Canvas.prototype.drawShadow = function (b, e, g, m, q, z, C) {
          var H = u(q, "HEAPF32"),
            G = u(z, "HEAPF32");
          e = u(e, "HEAPF32", rb);
          g = u(g, "HEAPF32", sb);
          this._drawShadow(b, e, g, m, H, G, C);
          y(H, q);
          y(G, z);
        };
        a.getShadowLocalBounds = function (b, e, g, m, q, z, C) {
          b = E(b);
          g = u(g, "HEAPF32", rb);
          m = u(m, "HEAPF32", sb);
          if (!this._getShadowLocalBounds(b, e, g, m, q, z, W)) return null;
          e = ia.toTypedArray();
          return C ? (C.set(e), C) : e.slice();
        };
        a.Canvas.prototype.drawTextBlob = function (b, e, g, m) {
          this._drawTextBlob(b, e, g, m);
        };
        a.Canvas.prototype.drawVertices = function (b, e, g) {
          this._drawVertices(b, e, g);
        };
        a.Canvas.prototype.getDeviceClipBounds = function (b) {
          this._getDeviceClipBounds(La);
          var e = Ua.toTypedArray();
          b ? b.set(e) : (b = e.slice());
          return b;
        };
        a.Canvas.prototype.quickReject = function (b) {
          b = J(b);
          return this._quickReject(b);
        };
        a.Canvas.prototype.getLocalToDevice = function () {
          this._getLocalToDevice(Ga);
          for (var b = Ga, e = Array(16), g = 0; 16 > g; g++)
            e[g] = a.HEAPF32[b / 4 + g];
          return e;
        };
        a.Canvas.prototype.getTotalMatrix = function () {
          this._getTotalMatrix(ja);
          for (var b = Array(9), e = 0; 9 > e; e++)
            b[e] = a.HEAPF32[ja / 4 + e];
          return b;
        };
        a.Canvas.prototype.makeSurface = function (b) {
          b = this._makeSurface(b);
          b.Ya = this.Ya;
          return b;
        };
        a.Canvas.prototype.readPixels = function (b, e, g, m, q) {
          return c(this, b, e, g, m, q);
        };
        a.Canvas.prototype.saveLayer = function (b, e, g, m, q) {
          e = J(e);
          return this._saveLayer(
            b || null,
            e,
            g || null,
            m || 0,
            q || a.TileMode.Clamp,
          );
        };
        a.Canvas.prototype.writePixels = function (b, e, g, m, q, z, C, H) {
          if (b.byteLength % (e * g))
            throw "pixels length must be a multiple of the srcWidth * srcHeight";
          var G = b.byteLength / (e * g);
          z = z || a.AlphaType.Unpremul;
          C = C || a.ColorType.RGBA_8888;
          H = H || a.ColorSpace.SRGB;
          var M = G * e;
          G = u(b, "HEAPU8");
          e = this._writePixels(
            { width: e, height: g, colorType: C, alphaType: z, colorSpace: H },
            G,
            M,
            m,
            q,
          );
          y(G, b);
          return e;
        };
        a.ColorFilter.MakeBlend = function (b, e, g) {
          b = Q(b);
          g = g || a.ColorSpace.SRGB;
          return a.ColorFilter._MakeBlend(b, e, g);
        };
        a.ColorFilter.MakeMatrix = function (b) {
          if (!b || 20 !== b.length) throw "invalid color matrix";
          var e = u(b, "HEAPF32"),
            g = a.ColorFilter._makeMatrix(e);
          y(e, b);
          return g;
        };
        a.ContourMeasure.prototype.getPosTan = function (b, e) {
          this._getPosTan(b, W);
          b = ia.toTypedArray();
          return e ? (e.set(b), e) : b.slice();
        };
        a.ImageFilter.prototype.getOutputBounds = function (b, e, g) {
          b = J(b, W);
          e = E(e);
          this._getOutputBounds(b, e, La);
          e = Ua.toTypedArray();
          return g ? (g.set(e), g) : e.slice();
        };
        a.ImageFilter.MakeDropShadow = function (b, e, g, m, q, z) {
          q = Q(q, Ba);
          return a.ImageFilter._MakeDropShadow(b, e, g, m, q, z);
        };
        a.ImageFilter.MakeDropShadowOnly = function (b, e, g, m, q, z) {
          q = Q(q, Ba);
          return a.ImageFilter._MakeDropShadowOnly(b, e, g, m, q, z);
        };
        a.ImageFilter.MakeImage = function (b, e, g, m) {
          g = J(g, W);
          m = J(m, xa);
          if ("B" in e && "C" in e)
            return a.ImageFilter._MakeImageCubic(b, e.B, e.C, g, m);
          const q = e.filter;
          let z = a.MipmapMode.None;
          "mipmap" in e && (z = e.mipmap);
          return a.ImageFilter._MakeImageOptions(b, q, z, g, m);
        };
        a.ImageFilter.MakeMatrixTransform = function (b, e, g) {
          b = E(b);
          if ("B" in e && "C" in e)
            return a.ImageFilter._MakeMatrixTransformCubic(b, e.B, e.C, g);
          const m = e.filter;
          let q = a.MipmapMode.None;
          "mipmap" in e && (q = e.mipmap);
          return a.ImageFilter._MakeMatrixTransformOptions(b, m, q, g);
        };
        a.Paint.prototype.getColor = function () {
          this._getColor(Ba);
          return S(Ba);
        };
        a.Paint.prototype.setColor = function (b, e) {
          e = e || null;
          b = Q(b);
          this._setColor(b, e);
        };
        a.Paint.prototype.setColorComponents = function (b, e, g, m, q) {
          q = q || null;
          b = R(b, e, g, m);
          this._setColor(b, q);
        };
        a.Path.prototype.getPoint = function (b, e) {
          this._getPoint(b, W);
          b = ia.toTypedArray();
          return e ? ((e[0] = b[0]), (e[1] = b[1]), e) : b.slice(0, 2);
        };
        a.Picture.prototype.makeShader = function (b, e, g, m, q) {
          m = E(m);
          q = J(q);
          return this._makeShader(b, e, g, m, q);
        };
        a.Picture.prototype.cullRect = function (b) {
          this._cullRect(W);
          var e = ia.toTypedArray();
          return b ? (b.set(e), b) : e.slice();
        };
        a.PictureRecorder.prototype.beginRecording = function (b, e) {
          b = J(b);
          return this._beginRecording(b, !!e);
        };
        a.Surface.prototype.getCanvas = function () {
          var b = this._getCanvas();
          b.Ya = this.Ya;
          return b;
        };
        a.Surface.prototype.makeImageSnapshot = function (b) {
          b = u(b, "HEAP32", La);
          return this._makeImageSnapshot(b);
        };
        a.Surface.prototype.makeSurface = function (b) {
          b = this._makeSurface(b);
          b.Ya = this.Ya;
          return b;
        };
        a.Surface.prototype.Wb = function (b, e) {
          this.qb || (this.qb = this.getCanvas());
          return requestAnimationFrame(
            function () {
              b(this.qb);
              this.flush(e);
            }.bind(this),
          );
        };
        a.Surface.prototype.requestAnimationFrame ||
          (a.Surface.prototype.requestAnimationFrame = a.Surface.prototype.Wb);
        a.Surface.prototype.Pb = function (b, e) {
          this.qb || (this.qb = this.getCanvas());
          requestAnimationFrame(
            function () {
              b(this.qb);
              this.flush(e);
              this.dispose();
            }.bind(this),
          );
        };
        a.Surface.prototype.drawOnce ||
          (a.Surface.prototype.drawOnce = a.Surface.prototype.Pb);
        a.PathEffect.MakeDash = function (b, e) {
          e ||= 0;
          if (!b.length || 1 === b.length % 2)
            throw "Intervals array must have even length";
          var g = u(b, "HEAPF32");
          e = a.PathEffect._MakeDash(g, b.length, e);
          y(g, b);
          return e;
        };
        a.PathEffect.MakeLine2D = function (b, e) {
          e = E(e);
          return a.PathEffect._MakeLine2D(b, e);
        };
        a.PathEffect.MakePath2D = function (b, e) {
          b = E(b);
          return a.PathEffect._MakePath2D(b, e);
        };
        a.Shader.MakeColor = function (b, e) {
          e = e || null;
          b = Q(b);
          return a.Shader._MakeColor(b, e);
        };
        a.Shader.Blend = a.Shader.MakeBlend;
        a.Shader.Color = a.Shader.MakeColor;
        a.Shader.MakeLinearGradient = function (b, e, g, m, q, z, C, H) {
          H = H || null;
          var G = D(g),
            M = u(m, "HEAPF32");
          C = C || 0;
          z = E(z);
          var N = ia.toTypedArray();
          N.set(b);
          N.set(e, 2);
          b = a.Shader._MakeLinearGradient(
            W,
            G.Ta,
            G.colorType,
            M,
            G.count,
            q,
            C,
            z,
            H,
          );
          y(G.Ta, g);
          m && y(M, m);
          return b;
        };
        a.Shader.MakeRadialGradient = function (b, e, g, m, q, z, C, H) {
          H = H || null;
          var G = D(g),
            M = u(m, "HEAPF32");
          C = C || 0;
          z = E(z);
          b = a.Shader._MakeRadialGradient(
            b[0],
            b[1],
            e,
            G.Ta,
            G.colorType,
            M,
            G.count,
            q,
            C,
            z,
            H,
          );
          y(G.Ta, g);
          m && y(M, m);
          return b;
        };
        a.Shader.MakeSweepGradient = function (b, e, g, m, q, z, C, H, G, M) {
          M = M || null;
          var N = D(g),
            X = u(m, "HEAPF32");
          C = C || 0;
          H = H || 0;
          G = G || 360;
          z = E(z);
          b = a.Shader._MakeSweepGradient(
            b,
            e,
            N.Ta,
            N.colorType,
            X,
            N.count,
            q,
            H,
            G,
            C,
            z,
            M,
          );
          y(N.Ta, g);
          m && y(X, m);
          return b;
        };
        a.Shader.MakeTwoPointConicalGradient = function (
          b,
          e,
          g,
          m,
          q,
          z,
          C,
          H,
          G,
          M,
        ) {
          M = M || null;
          var N = D(q),
            X = u(z, "HEAPF32");
          G = G || 0;
          H = E(H);
          var ea = ia.toTypedArray();
          ea.set(b);
          ea.set(g, 2);
          b = a.Shader._MakeTwoPointConicalGradient(
            W,
            e,
            m,
            N.Ta,
            N.colorType,
            X,
            N.count,
            C,
            G,
            H,
            M,
          );
          y(N.Ta, q);
          z && y(X, z);
          return b;
        };
        a.Vertices.prototype.bounds = function (b) {
          this._bounds(W);
          var e = ia.toTypedArray();
          return b ? (b.set(e), b) : e.slice();
        };
        a.Ja &&
          a.Ja.forEach(function (b) {
            b();
          });
      };
      a.computeTonalColors = function (c) {
        var b = u(c.ambient, "HEAPF32"),
          e = u(c.spot, "HEAPF32");
        this._computeTonalColors(b, e);
        var g = { ambient: S(b), spot: S(e) };
        y(b, c.ambient);
        y(e, c.spot);
        return g;
      };
      a.LTRBRect = function (c, b, e, g) {
        return Float32Array.of(c, b, e, g);
      };
      a.XYWHRect = function (c, b, e, g) {
        return Float32Array.of(c, b, c + e, b + g);
      };
      a.LTRBiRect = function (c, b, e, g) {
        return Int32Array.of(c, b, e, g);
      };
      a.XYWHiRect = function (c, b, e, g) {
        return Int32Array.of(c, b, c + e, b + g);
      };
      a.RRectXY = function (c, b, e) {
        return Float32Array.of(c[0], c[1], c[2], c[3], b, e, b, e, b, e, b, e);
      };
      a.MakeAnimatedImageFromEncoded = function (c) {
        c = new Uint8Array(c);
        var b = a._malloc(c.byteLength);
        a.HEAPU8.set(c, b);
        return (c = a._decodeAnimatedImage(b, c.byteLength)) ? c : null;
      };
      a.MakeImageFromEncoded = function (c) {
        c = new Uint8Array(c);
        var b = a._malloc(c.byteLength);
        a.HEAPU8.set(c, b);
        return (c = a._decodeImage(b, c.byteLength)) ? c : null;
      };
      var Va = null;
      a.MakeImageFromCanvasImageSource = function (c) {
        var b = a.Rb(c),
          e = a.Qb(c);
        Va ||= document.createElement("canvas");
        Va.width = b;
        Va.height = e;
        var g = Va.getContext("2d", { willReadFrequently: !0 });
        g.drawImage(c, 0, 0);
        c = g.getImageData(0, 0, b, e);
        return a.MakeImage(
          {
            width: b,
            height: e,
            alphaType: a.AlphaType.Unpremul,
            colorType: a.ColorType.RGBA_8888,
            colorSpace: a.ColorSpace.SRGB,
          },
          c.data,
          4 * b,
        );
      };
      a.MakeImage = function (c, b, e) {
        var g = a._malloc(b.length);
        a.HEAPU8.set(b, g);
        return a._MakeImage(c, g, b.length, e);
      };
      a.MakeVertices = function (c, b, e, g, m, q) {
        var z = (m && m.length) || 0,
          C = 0;
        e && e.length && (C |= 1);
        g && g.length && (C |= 2);
        void 0 === q || q || (C |= 4);
        c = new a._VerticesBuilder(c, b.length / 2, z, C);
        u(b, "HEAPF32", c.positions());
        c.texCoords() && u(e, "HEAPF32", c.texCoords());
        c.colors() && u(t(g), "HEAPU32", c.colors());
        c.indices() && u(m, "HEAPU16", c.indices());
        return c.detach();
      };
      a.Matrix = {};
      a.Matrix.identity = function () {
        return h(3);
      };
      a.Matrix.invert = function (c) {
        var b =
          c[0] * c[4] * c[8] +
          c[1] * c[5] * c[6] +
          c[2] * c[3] * c[7] -
          c[2] * c[4] * c[6] -
          c[1] * c[3] * c[8] -
          c[0] * c[5] * c[7];
        return b
          ? [
              (c[4] * c[8] - c[5] * c[7]) / b,
              (c[2] * c[7] - c[1] * c[8]) / b,
              (c[1] * c[5] - c[2] * c[4]) / b,
              (c[5] * c[6] - c[3] * c[8]) / b,
              (c[0] * c[8] - c[2] * c[6]) / b,
              (c[2] * c[3] - c[0] * c[5]) / b,
              (c[3] * c[7] - c[4] * c[6]) / b,
              (c[1] * c[6] - c[0] * c[7]) / b,
              (c[0] * c[4] - c[1] * c[3]) / b,
            ]
          : null;
      };
      a.Matrix.mapPoints = function (c, b) {
        for (var e = 0; e < b.length; e += 2) {
          var g = b[e],
            m = b[e + 1],
            q = c[6] * g + c[7] * m + c[8],
            z = c[3] * g + c[4] * m + c[5];
          b[e] = (c[0] * g + c[1] * m + c[2]) / q;
          b[e + 1] = z / q;
        }
        return b;
      };
      a.Matrix.multiply = function () {
        return Ha(3, arguments);
      };
      a.Matrix.rotated = function (c, b, e) {
        b = b || 0;
        e = e || 0;
        var g = Math.sin(c);
        c = Math.cos(c);
        return [c, -g, Z(g, e, 1 - c, b), g, c, Z(-g, b, 1 - c, e), 0, 0, 1];
      };
      a.Matrix.scaled = function (c, b, e, g) {
        e = e || 0;
        g = g || 0;
        var m = d([c, b], h(3), 3, 0, 1);
        return d([e - c * e, g - b * g], m, 3, 2, 0);
      };
      a.Matrix.skewed = function (c, b, e, g) {
        e = e || 0;
        g = g || 0;
        var m = d([c, b], h(3), 3, 1, -1);
        return d([-c * e, -b * g], m, 3, 2, 0);
      };
      a.Matrix.translated = function (c, b) {
        return d(arguments, h(3), 3, 2, 0);
      };
      a.Vector = {};
      a.Vector.dot = function (c, b) {
        return c
          .map(function (e, g) {
            return e * b[g];
          })
          .reduce(function (e, g) {
            return e + g;
          });
      };
      a.Vector.lengthSquared = function (c) {
        return a.Vector.dot(c, c);
      };
      a.Vector.length = function (c) {
        return Math.sqrt(a.Vector.lengthSquared(c));
      };
      a.Vector.mulScalar = function (c, b) {
        return c.map(function (e) {
          return e * b;
        });
      };
      a.Vector.add = function (c, b) {
        return c.map(function (e, g) {
          return e + b[g];
        });
      };
      a.Vector.sub = function (c, b) {
        return c.map(function (e, g) {
          return e - b[g];
        });
      };
      a.Vector.dist = function (c, b) {
        return a.Vector.length(a.Vector.sub(c, b));
      };
      a.Vector.normalize = function (c) {
        return a.Vector.mulScalar(c, 1 / a.Vector.length(c));
      };
      a.Vector.cross = function (c, b) {
        return [
          c[1] * b[2] - c[2] * b[1],
          c[2] * b[0] - c[0] * b[2],
          c[0] * b[1] - c[1] * b[0],
        ];
      };
      a.M44 = {};
      a.M44.identity = function () {
        return h(4);
      };
      a.M44.translated = function (c) {
        return d(c, h(4), 4, 3, 0);
      };
      a.M44.scaled = function (c) {
        return d(c, h(4), 4, 0, 1);
      };
      a.M44.rotated = function (c, b) {
        return a.M44.rotatedUnitSinCos(
          a.Vector.normalize(c),
          Math.sin(b),
          Math.cos(b),
        );
      };
      a.M44.rotatedUnitSinCos = function (c, b, e) {
        var g = c[0],
          m = c[1];
        c = c[2];
        var q = 1 - e;
        return [
          q * g * g + e,
          q * g * m - b * c,
          q * g * c + b * m,
          0,
          q * g * m + b * c,
          q * m * m + e,
          q * m * c - b * g,
          0,
          q * g * c - b * m,
          q * m * c + b * g,
          q * c * c + e,
          0,
          0,
          0,
          0,
          1,
        ];
      };
      a.M44.lookat = function (c, b, e) {
        b = a.Vector.normalize(a.Vector.sub(b, c));
        e = a.Vector.normalize(e);
        e = a.Vector.normalize(a.Vector.cross(b, e));
        var g = a.M44.identity();
        d(e, g, 4, 0, 0);
        d(a.Vector.cross(e, b), g, 4, 1, 0);
        d(a.Vector.mulScalar(b, -1), g, 4, 2, 0);
        d(c, g, 4, 3, 0);
        c = a.M44.invert(g);
        return null === c ? a.M44.identity() : c;
      };
      a.M44.perspective = function (c, b, e) {
        var g = 1 / (b - c);
        e /= 2;
        e = Math.cos(e) / Math.sin(e);
        return [
          e,
          0,
          0,
          0,
          0,
          e,
          0,
          0,
          0,
          0,
          (b + c) * g,
          2 * b * c * g,
          0,
          0,
          -1,
          1,
        ];
      };
      a.M44.rc = function (c, b, e) {
        return c[4 * b + e];
      };
      a.M44.multiply = function () {
        return Ha(4, arguments);
      };
      a.M44.invert = function (c) {
        var b = c[0],
          e = c[4],
          g = c[8],
          m = c[12],
          q = c[1],
          z = c[5],
          C = c[9],
          H = c[13],
          G = c[2],
          M = c[6],
          N = c[10],
          X = c[14],
          ea = c[3],
          ya = c[7],
          ta = c[11];
        c = c[15];
        var ua = b * z - e * q,
          za = b * C - g * q,
          Aa = b * H - m * q,
          fa = e * C - g * z,
          A = e * H - m * z,
          f = g * H - m * C,
          l = G * ya - M * ea,
          p = G * ta - N * ea,
          r = G * c - X * ea,
          w = M * ta - N * ya,
          B = M * c - X * ya,
          F = N * c - X * ta,
          O = ua * F - za * B + Aa * w + fa * r - A * p + f * l,
          P = 1 / O;
        if (0 === O || Infinity === P) return null;
        ua *= P;
        za *= P;
        Aa *= P;
        fa *= P;
        A *= P;
        f *= P;
        l *= P;
        p *= P;
        r *= P;
        w *= P;
        B *= P;
        F *= P;
        b = [
          z * F - C * B + H * w,
          C * r - q * F - H * p,
          q * B - z * r + H * l,
          z * p - q * w - C * l,
          g * B - e * F - m * w,
          b * F - g * r + m * p,
          e * r - b * B - m * l,
          b * w - e * p + g * l,
          ya * f - ta * A + c * fa,
          ta * Aa - ea * f - c * za,
          ea * A - ya * Aa + c * ua,
          ya * za - ea * fa - ta * ua,
          N * A - M * f - X * fa,
          G * f - N * Aa + X * za,
          M * Aa - G * A - X * ua,
          G * fa - M * za + N * ua,
        ];
        return b.every(function (qa) {
          return !isNaN(qa) && Infinity !== qa && -Infinity !== qa;
        })
          ? b
          : null;
      };
      a.M44.transpose = function (c) {
        return [
          c[0],
          c[4],
          c[8],
          c[12],
          c[1],
          c[5],
          c[9],
          c[13],
          c[2],
          c[6],
          c[10],
          c[14],
          c[3],
          c[7],
          c[11],
          c[15],
        ];
      };
      a.M44.mustInvert = function (c) {
        c = a.M44.invert(c);
        if (null === c) throw "Matrix not invertible";
        return c;
      };
      a.M44.setupCamera = function (c, b, e) {
        var g = a.M44.lookat(e.eye, e.coa, e.up);
        e = a.M44.perspective(e.near, e.far, e.angle);
        b = [(c[2] - c[0]) / 2, (c[3] - c[1]) / 2, b];
        c = a.M44.multiply(
          a.M44.translated([(c[0] + c[2]) / 2, (c[1] + c[3]) / 2, 0]),
          a.M44.scaled(b),
        );
        return a.M44.multiply(c, e, g, a.M44.mustInvert(c));
      };
      a.ColorMatrix = {};
      a.ColorMatrix.identity = function () {
        var c = new Float32Array(20);
        c[0] = 1;
        c[6] = 1;
        c[12] = 1;
        c[18] = 1;
        return c;
      };
      a.ColorMatrix.scaled = function (c, b, e, g) {
        var m = new Float32Array(20);
        m[0] = c;
        m[6] = b;
        m[12] = e;
        m[18] = g;
        return m;
      };
      var qc = [
        [6, 7, 11, 12],
        [0, 10, 2, 12],
        [0, 1, 5, 6],
      ];
      a.ColorMatrix.rotated = function (c, b, e) {
        var g = a.ColorMatrix.identity();
        c = qc[c];
        g[c[0]] = e;
        g[c[1]] = b;
        g[c[2]] = -b;
        g[c[3]] = e;
        return g;
      };
      a.ColorMatrix.postTranslate = function (c, b, e, g, m) {
        c[4] += b;
        c[9] += e;
        c[14] += g;
        c[19] += m;
        return c;
      };
      a.ColorMatrix.concat = function (c, b) {
        for (var e = new Float32Array(20), g = 0, m = 0; 20 > m; m += 5) {
          for (var q = 0; 4 > q; q++)
            e[g++] =
              c[m] * b[q] +
              c[m + 1] * b[q + 5] +
              c[m + 2] * b[q + 10] +
              c[m + 3] * b[q + 15];
          e[g++] =
            c[m] * b[4] +
            c[m + 1] * b[9] +
            c[m + 2] * b[14] +
            c[m + 3] * b[19] +
            c[m + 4];
        }
        return e;
      };
      a.Ja = a.Ja || [];
      a.Ja.push(function () {});
      a.Ja = a.Ja || [];
      a.Ja.push(function () {
        a.Canvas.prototype.drawText = function (c, b, e, g, m) {
          var q = ma(c),
            z = a._malloc(q + 1);
          na(c, z, q + 1);
          this._drawSimpleText(z, q, b, e, m, g);
          a._free(z);
        };
        a.Canvas.prototype.drawGlyphs = function (c, b, e, g, m, q) {
          if (!(2 * c.length <= b.length))
            throw "Not enough positions for the array of gyphs";
          const z = u(c, "HEAPU16"),
            C = u(b, "HEAPF32");
          this._drawGlyphs(c.length, z, C, e, g, m, q);
          y(C, b);
          y(z, c);
        };
        a.Font.prototype.getGlyphBounds = function (c, b, e) {
          var g = u(c, "HEAPU16"),
            m = a._malloc(16 * c.length);
          this._getGlyphWidthBounds(g, c.length, V, m, b || null);
          b = new Float32Array(a.HEAPU8.buffer, m, 4 * c.length);
          y(g, c);
          if (e) return (e.set(b), a._free(m), e);
          c = Float32Array.from(b);
          a._free(m);
          return c;
        };
        a.Font.prototype.getGlyphIDs = function (c, b, e) {
          b || (b = c.length);
          var g = ma(c) + 1,
            m = a._malloc(g);
          na(c, m, g);
          c = a._malloc(2 * b);
          b = this._getGlyphIDs(m, g - 1, b, c);
          a._free(m);
          if (0 > b) return (a._free(c), null);
          m = new Uint16Array(a.HEAPU8.buffer, c, b);
          if (e) return (e.set(m), a._free(c), e);
          e = Uint16Array.from(m);
          a._free(c);
          return e;
        };
        a.Font.prototype.getGlyphIntercepts = function (c, b, e, g) {
          var m = u(c, "HEAPU16"),
            q = u(b, "HEAPF32");
          return this._getGlyphIntercepts(
            m,
            c.length,
            !(c && c._ck),
            q,
            b.length,
            !(b && b._ck),
            e,
            g,
          );
        };
        a.Font.prototype.getGlyphWidths = function (c, b, e) {
          var g = u(c, "HEAPU16"),
            m = a._malloc(4 * c.length);
          this._getGlyphWidthBounds(g, c.length, m, V, b || null);
          b = new Float32Array(a.HEAPU8.buffer, m, c.length);
          y(g, c);
          if (e) return (e.set(b), a._free(m), e);
          c = Float32Array.from(b);
          a._free(m);
          return c;
        };
        a.FontMgr.FromData = function () {
          if (!arguments.length) return null;
          var c = arguments;
          1 === c.length && Array.isArray(c[0]) && (c = arguments[0]);
          if (!c.length) return null;
          for (var b = [], e = [], g = 0; g < c.length; g++) {
            var m = new Uint8Array(c[g]),
              q = u(m, "HEAPU8");
            b.push(q);
            e.push(m.byteLength);
          }
          b = u(b, "HEAPU32");
          e = u(e, "HEAPU32");
          c = a.FontMgr._fromData(b, e, c.length);
          a._free(b);
          a._free(e);
          return c;
        };
        a.Typeface.MakeTypefaceFromData = function (c) {
          c = new Uint8Array(c);
          var b = u(c, "HEAPU8");
          return (c = a.Typeface._MakeTypefaceFromData(b, c.byteLength))
            ? c
            : null;
        };
        a.Typeface.MakeFreeTypeFaceFromData = a.Typeface.MakeTypefaceFromData;
        a.Typeface.prototype.getGlyphIDs = function (c, b, e) {
          b || (b = c.length);
          var g = ma(c) + 1,
            m = a._malloc(g);
          na(c, m, g);
          c = a._malloc(2 * b);
          b = this._getGlyphIDs(m, g - 1, b, c);
          a._free(m);
          if (0 > b) return (a._free(c), null);
          m = new Uint16Array(a.HEAPU8.buffer, c, b);
          if (e) return (e.set(m), a._free(c), e);
          e = Uint16Array.from(m);
          a._free(c);
          return e;
        };
        a.TextBlob.MakeOnPath = function (c, b, e, g) {
          if (c && c.length && b && b.countPoints()) {
            if (1 === b.countPoints()) return this.MakeFromText(c, e);
            g ||= 0;
            var m = e.getGlyphIDs(c);
            m = e.getGlyphWidths(m);
            var q = [];
            b = new a.ContourMeasureIter(b, !1, 1);
            for (
              var z = b.next(), C = new Float32Array(4), H = 0;
              H < c.length && z;
              H++
            ) {
              var G = m[H];
              g += G / 2;
              if (g > z.length()) {
                z.delete();
                z = b.next();
                if (!z) {
                  c = c.substring(0, H);
                  break;
                }
                g = G / 2;
              }
              z.getPosTan(g, C);
              var M = C[2],
                N = C[3];
              q.push(M, N, C[0] - (G / 2) * M, C[1] - (G / 2) * N);
              g += G / 2;
            }
            c = this.MakeFromRSXform(c, q, e);
            z && z.delete();
            b.delete();
            return c;
          }
        };
        a.TextBlob.MakeFromRSXform = function (c, b, e) {
          var g = ma(c) + 1,
            m = a._malloc(g);
          na(c, m, g);
          c = u(b, "HEAPF32");
          e = a.TextBlob._MakeFromRSXform(m, g - 1, c, e);
          a._free(m);
          return e ? e : null;
        };
        a.TextBlob.MakeFromRSXformGlyphs = function (c, b, e) {
          var g = u(c, "HEAPU16");
          b = u(b, "HEAPF32");
          e = a.TextBlob._MakeFromRSXformGlyphs(g, 2 * c.length, b, e);
          y(g, c);
          return e ? e : null;
        };
        a.TextBlob.MakeFromGlyphs = function (c, b) {
          var e = u(c, "HEAPU16");
          b = a.TextBlob._MakeFromGlyphs(e, 2 * c.length, b);
          y(e, c);
          return b ? b : null;
        };
        a.TextBlob.MakeFromText = function (c, b) {
          var e = ma(c) + 1,
            g = a._malloc(e);
          na(c, g, e);
          c = a.TextBlob._MakeFromText(g, e - 1, b);
          a._free(g);
          return c ? c : null;
        };
        a.MallocGlyphIDs = function (c) {
          return a.Malloc(Uint16Array, c);
        };
      });
      a.Ja = a.Ja || [];
      a.Ja.push(function () {
        a.MakePicture = function (c) {
          c = new Uint8Array(c);
          var b = a._malloc(c.byteLength);
          a.HEAPU8.set(c, b);
          return (c = a._MakePicture(b, c.byteLength)) ? c : null;
        };
      });
      a.Ja = a.Ja || [];
      a.Ja.push(function () {
        a.RuntimeEffect.Make = function (c, b) {
          return a.RuntimeEffect._Make(c, {
            onError:
              b ||
              function (e) {
                console.log("RuntimeEffect error", e);
              },
          });
        };
        a.RuntimeEffect.MakeForBlender = function (c, b) {
          return a.RuntimeEffect._MakeForBlender(c, {
            onError:
              b ||
              function (e) {
                console.log("RuntimeEffect error", e);
              },
          });
        };
        a.RuntimeEffect.prototype.makeShader = function (c, b) {
          var e = !c._ck,
            g = u(c, "HEAPF32");
          b = E(b);
          return this._makeShader(g, 4 * c.length, e, b);
        };
        a.RuntimeEffect.prototype.makeShaderWithChildren = function (c, b, e) {
          var g = !c._ck,
            m = u(c, "HEAPF32");
          e = E(e);
          for (var q = [], z = 0; z < b.length; z++) q.push(b[z].ya.Ea);
          b = u(q, "HEAPU32");
          return this._makeShaderWithChildren(
            m,
            4 * c.length,
            g,
            b,
            q.length,
            e,
          );
        };
        a.RuntimeEffect.prototype.makeBlender = function (c) {
          var b = !c._ck,
            e = u(c, "HEAPF32");
          return this._makeBlender(e, 4 * c.length, b);
        };
      });
      (function () {
        function c(A) {
          for (var f = 0; f < A.length; f++)
            if (void 0 !== A[f] && !Number.isFinite(A[f])) return !1;
          return !0;
        }
        function b(A) {
          var f = a.getColorComponents(A);
          A = f[0];
          var l = f[1],
            p = f[2];
          f = f[3];
          if (1 === f)
            return (
              (A = A.toString(16).toLowerCase()),
              (l = l.toString(16).toLowerCase()),
              (p = p.toString(16).toLowerCase()),
              (A = 1 === A.length ? "0" + A : A),
              (l = 1 === l.length ? "0" + l : l),
              (p = 1 === p.length ? "0" + p : p),
              "#" + A + l + p
            );
          f = 0 === f || 1 === f ? f : f.toFixed(8);
          return "rgba(" + A + ", " + l + ", " + p + ", " + f + ")";
        }
        function e(A) {
          return a.parseColorString(A, za);
        }
        function g(A) {
          A = Aa.exec(A);
          if (!A) return null;
          var f = parseFloat(A[4]),
            l = 16;
          switch (A[5]) {
            case "em":
            case "rem":
              l = 16 * f;
              break;
            case "pt":
              l = (4 * f) / 3;
              break;
            case "px":
              l = f;
              break;
            case "pc":
              l = 16 * f;
              break;
            case "in":
              l = 96 * f;
              break;
            case "cm":
              l = (96 * f) / 2.54;
              break;
            case "mm":
              l = (96 / 25.4) * f;
              break;
            case "q":
              l = (96 / 25.4 / 4) * f;
              break;
            case "%":
              l = (16 / 75) * f;
          }
          return {
            style: A[1],
            variant: A[2],
            weight: A[3],
            sizePx: l,
            family: A[6].trim(),
          };
        }
        function m() {
          fa ||= {
            "Noto Mono": { "*": a.Typeface.GetDefault() },
            monospace: { "*": a.Typeface.GetDefault() },
          };
        }
        function q(A) {
          this.za = A;
          this.Ba = new a.Paint();
          this.Ba.setAntiAlias(!0);
          this.Ba.setStrokeMiter(10);
          this.Ba.setStrokeCap(a.StrokeCap.Butt);
          this.Ba.setStrokeJoin(a.StrokeJoin.Miter);
          this.zb = "10px monospace";
          this.$a = new a.Font(a.Typeface.GetDefault(), 10);
          this.$a.setSubpixel(!0);
          this.Oa = this.Ua = a.BLACK;
          this.ib = 0;
          this.sb = a.TRANSPARENT;
          this.kb = this.jb = 0;
          this.tb = this.Xa = 1;
          this.rb = 0;
          this.hb = [];
          this.Aa = a.BlendMode.SrcOver;
          this.Ba.setStrokeWidth(this.tb);
          this.Ba.setBlendMode(this.Aa);
          this.Da = new a.PathBuilder();
          this.Fa = a.Matrix.identity();
          this.Jb = [];
          this.ob = [];
          this.Za = function () {
            this.Da.delete();
            this.Ba.delete();
            this.$a.delete();
            this.ob.forEach(function (f) {
              f.Za();
            });
          };
          Object.defineProperty(this, "currentTransform", {
            enumerable: !0,
            get: function () {
              return {
                a: this.Fa[0],
                c: this.Fa[1],
                e: this.Fa[2],
                b: this.Fa[3],
                d: this.Fa[4],
                f: this.Fa[5],
              };
            },
            set: function (f) {
              f.a && this.setTransform(f.a, f.b, f.c, f.d, f.e, f.f);
            },
          });
          Object.defineProperty(this, "fillStyle", {
            enumerable: !0,
            get: function () {
              return k(this.Oa) ? b(this.Oa) : this.Oa;
            },
            set: function (f) {
              "string" === typeof f ? (this.Oa = e(f)) : f.gb && (this.Oa = f);
            },
          });
          Object.defineProperty(this, "font", {
            enumerable: !0,
            get: function () {
              return this.zb;
            },
            set: function (f) {
              var l = g(f);
              var p =
                (l.style || "normal") +
                "|" +
                (l.variant || "normal") +
                "|" +
                (l.weight || "normal");
              var r = l.family;
              m();
              p = fa[r] ? fa[r][p] || fa[r]["*"] : a.Typeface.GetDefault();
              l.typeface = p;
              l &&
                (this.$a.setSize(l.sizePx),
                this.$a.setTypeface(l.typeface),
                (this.zb = f));
            },
          });
          Object.defineProperty(this, "globalAlpha", {
            enumerable: !0,
            get: function () {
              return this.Xa;
            },
            set: function (f) {
              !isFinite(f) || 0 > f || 1 < f || (this.Xa = f);
            },
          });
          Object.defineProperty(this, "globalCompositeOperation", {
            enumerable: !0,
            get: function () {
              switch (this.Aa) {
                case a.BlendMode.SrcOver:
                  return "source-over";
                case a.BlendMode.DstOver:
                  return "destination-over";
                case a.BlendMode.Src:
                  return "copy";
                case a.BlendMode.Dst:
                  return "destination";
                case a.BlendMode.Clear:
                  return "clear";
                case a.BlendMode.SrcIn:
                  return "source-in";
                case a.BlendMode.DstIn:
                  return "destination-in";
                case a.BlendMode.SrcOut:
                  return "source-out";
                case a.BlendMode.DstOut:
                  return "destination-out";
                case a.BlendMode.SrcATop:
                  return "source-atop";
                case a.BlendMode.DstATop:
                  return "destination-atop";
                case a.BlendMode.Xor:
                  return "xor";
                case a.BlendMode.Plus:
                  return "lighter";
                case a.BlendMode.Multiply:
                  return "multiply";
                case a.BlendMode.Screen:
                  return "screen";
                case a.BlendMode.Overlay:
                  return "overlay";
                case a.BlendMode.Darken:
                  return "darken";
                case a.BlendMode.Lighten:
                  return "lighten";
                case a.BlendMode.ColorDodge:
                  return "color-dodge";
                case a.BlendMode.ColorBurn:
                  return "color-burn";
                case a.BlendMode.HardLight:
                  return "hard-light";
                case a.BlendMode.SoftLight:
                  return "soft-light";
                case a.BlendMode.Difference:
                  return "difference";
                case a.BlendMode.Exclusion:
                  return "exclusion";
                case a.BlendMode.Hue:
                  return "hue";
                case a.BlendMode.Saturation:
                  return "saturation";
                case a.BlendMode.Color:
                  return "color";
                case a.BlendMode.Luminosity:
                  return "luminosity";
              }
            },
            set: function (f) {
              switch (f) {
                case "source-over":
                  this.Aa = a.BlendMode.SrcOver;
                  break;
                case "destination-over":
                  this.Aa = a.BlendMode.DstOver;
                  break;
                case "copy":
                  this.Aa = a.BlendMode.Src;
                  break;
                case "destination":
                  this.Aa = a.BlendMode.Dst;
                  break;
                case "clear":
                  this.Aa = a.BlendMode.Clear;
                  break;
                case "source-in":
                  this.Aa = a.BlendMode.SrcIn;
                  break;
                case "destination-in":
                  this.Aa = a.BlendMode.DstIn;
                  break;
                case "source-out":
                  this.Aa = a.BlendMode.SrcOut;
                  break;
                case "destination-out":
                  this.Aa = a.BlendMode.DstOut;
                  break;
                case "source-atop":
                  this.Aa = a.BlendMode.SrcATop;
                  break;
                case "destination-atop":
                  this.Aa = a.BlendMode.DstATop;
                  break;
                case "xor":
                  this.Aa = a.BlendMode.Xor;
                  break;
                case "lighter":
                  this.Aa = a.BlendMode.Plus;
                  break;
                case "plus-lighter":
                  this.Aa = a.BlendMode.Plus;
                  break;
                case "plus-darker":
                  throw "plus-darker is not supported";
                case "multiply":
                  this.Aa = a.BlendMode.Multiply;
                  break;
                case "screen":
                  this.Aa = a.BlendMode.Screen;
                  break;
                case "overlay":
                  this.Aa = a.BlendMode.Overlay;
                  break;
                case "darken":
                  this.Aa = a.BlendMode.Darken;
                  break;
                case "lighten":
                  this.Aa = a.BlendMode.Lighten;
                  break;
                case "color-dodge":
                  this.Aa = a.BlendMode.ColorDodge;
                  break;
                case "color-burn":
                  this.Aa = a.BlendMode.ColorBurn;
                  break;
                case "hard-light":
                  this.Aa = a.BlendMode.HardLight;
                  break;
                case "soft-light":
                  this.Aa = a.BlendMode.SoftLight;
                  break;
                case "difference":
                  this.Aa = a.BlendMode.Difference;
                  break;
                case "exclusion":
                  this.Aa = a.BlendMode.Exclusion;
                  break;
                case "hue":
                  this.Aa = a.BlendMode.Hue;
                  break;
                case "saturation":
                  this.Aa = a.BlendMode.Saturation;
                  break;
                case "color":
                  this.Aa = a.BlendMode.Color;
                  break;
                case "luminosity":
                  this.Aa = a.BlendMode.Luminosity;
                  break;
                default:
                  return;
              }
              this.Ba.setBlendMode(this.Aa);
            },
          });
          Object.defineProperty(this, "imageSmoothingEnabled", {
            enumerable: !0,
            get: function () {
              return !0;
            },
            set: function () {},
          });
          Object.defineProperty(this, "imageSmoothingQuality", {
            enumerable: !0,
            get: function () {
              return "high";
            },
            set: function () {},
          });
          Object.defineProperty(this, "lineCap", {
            enumerable: !0,
            get: function () {
              switch (this.Ba.getStrokeCap()) {
                case a.StrokeCap.Butt:
                  return "butt";
                case a.StrokeCap.Round:
                  return "round";
                case a.StrokeCap.Square:
                  return "square";
              }
            },
            set: function (f) {
              switch (f) {
                case "butt":
                  this.Ba.setStrokeCap(a.StrokeCap.Butt);
                  break;
                case "round":
                  this.Ba.setStrokeCap(a.StrokeCap.Round);
                  break;
                case "square":
                  this.Ba.setStrokeCap(a.StrokeCap.Square);
              }
            },
          });
          Object.defineProperty(this, "lineDashOffset", {
            enumerable: !0,
            get: function () {
              return this.rb;
            },
            set: function (f) {
              isFinite(f) && (this.rb = f);
            },
          });
          Object.defineProperty(this, "lineJoin", {
            enumerable: !0,
            get: function () {
              switch (this.Ba.getStrokeJoin()) {
                case a.StrokeJoin.Miter:
                  return "miter";
                case a.StrokeJoin.Round:
                  return "round";
                case a.StrokeJoin.Bevel:
                  return "bevel";
              }
            },
            set: function (f) {
              switch (f) {
                case "miter":
                  this.Ba.setStrokeJoin(a.StrokeJoin.Miter);
                  break;
                case "round":
                  this.Ba.setStrokeJoin(a.StrokeJoin.Round);
                  break;
                case "bevel":
                  this.Ba.setStrokeJoin(a.StrokeJoin.Bevel);
              }
            },
          });
          Object.defineProperty(this, "lineWidth", {
            enumerable: !0,
            get: function () {
              return this.Ba.getStrokeWidth();
            },
            set: function (f) {
              0 >= f || !f || ((this.tb = f), this.Ba.setStrokeWidth(f));
            },
          });
          Object.defineProperty(this, "miterLimit", {
            enumerable: !0,
            get: function () {
              return this.Ba.getStrokeMiter();
            },
            set: function (f) {
              0 >= f || !f || this.Ba.setStrokeMiter(f);
            },
          });
          Object.defineProperty(this, "shadowBlur", {
            enumerable: !0,
            get: function () {
              return this.ib;
            },
            set: function (f) {
              0 > f || !isFinite(f) || (this.ib = f);
            },
          });
          Object.defineProperty(this, "shadowColor", {
            enumerable: !0,
            get: function () {
              return b(this.sb);
            },
            set: function (f) {
              this.sb = e(f);
            },
          });
          Object.defineProperty(this, "shadowOffsetX", {
            enumerable: !0,
            get: function () {
              return this.jb;
            },
            set: function (f) {
              isFinite(f) && (this.jb = f);
            },
          });
          Object.defineProperty(this, "shadowOffsetY", {
            enumerable: !0,
            get: function () {
              return this.kb;
            },
            set: function (f) {
              isFinite(f) && (this.kb = f);
            },
          });
          Object.defineProperty(this, "strokeStyle", {
            enumerable: !0,
            get: function () {
              return b(this.Ua);
            },
            set: function (f) {
              "string" === typeof f ? (this.Ua = e(f)) : f.gb && (this.Ua = f);
            },
          });
          this.arc = function (f, l, p, r, w, B) {
            X(this.Da, f, l, p, p, 0, r, w, B);
          };
          this.arcTo = function (f, l, p, r, w) {
            M(this.Da, f, l, p, r, w);
          };
          this.beginPath = function () {
            this.Da.delete();
            this.Da = new a.PathBuilder();
          };
          this.bezierCurveTo = function (f, l, p, r, w, B) {
            var F = this.Da;
            c([f, l, p, r, w, B]) &&
              (F.isEmpty() && F.moveTo(f, l), F.cubicTo(f, l, p, r, w, B));
          };
          this.clearRect = function (f, l, p, r) {
            this.Ba.setStyle(a.PaintStyle.Fill);
            this.Ba.setBlendMode(a.BlendMode.Clear);
            this.za.drawRect(a.XYWHRect(f, l, p, r), this.Ba);
            this.Ba.setBlendMode(this.Aa);
          };
          this.clip = function (f, l) {
            if ("string" === typeof f) {
              l = f;
              var p = this.Da.snapshot();
            } else f && f.Wa && (p = f.Wa());
            p ||= this.Da.snapshot();
            l && "evenodd" === l.toLowerCase()
              ? p.setFillType(a.FillType.EvenOdd)
              : p.setFillType(a.FillType.Winding);
            this.za.clipPath(p, a.ClipOp.Intersect, !0);
            p.delete();
          };
          this.closePath = function () {
            var f = this.Da;
            f.isEmpty() || (1 != f.countPoints() && f.close());
          };
          this.createImageData = function () {
            if (1 === arguments.length) {
              var f = arguments[0];
              return new H(
                new Uint8ClampedArray(4 * f.width * f.height),
                f.width,
                f.height,
              );
            }
            if (2 === arguments.length) {
              f = arguments[0];
              var l = arguments[1];
              return new H(new Uint8ClampedArray(4 * f * l), f, l);
            }
            throw (
              "createImageData expects 1 or 2 arguments, got " +
              arguments.length
            );
          };
          this.createLinearGradient = function (f, l, p, r) {
            if (c(arguments)) {
              var w = new G(f, l, p, r);
              this.ob.push(w);
              return w;
            }
          };
          this.createPattern = function (f, l) {
            f = new ta(f, l);
            this.ob.push(f);
            return f;
          };
          this.createRadialGradient = function (f, l, p, r, w, B) {
            if (c(arguments)) {
              var F = new ua(f, l, p, r, w, B);
              this.ob.push(F);
              return F;
            }
          };
          this.drawImage = function (f) {
            f instanceof C && (f = f.Nb());
            var l = this.yb();
            if (3 === arguments.length || 5 === arguments.length)
              var p = a.XYWHRect(
                  arguments[1],
                  arguments[2],
                  arguments[3] || f.width(),
                  arguments[4] || f.height(),
                ),
                r = a.XYWHRect(0, 0, f.width(), f.height());
            else if (9 === arguments.length)
              ((p = a.XYWHRect(
                arguments[5],
                arguments[6],
                arguments[7],
                arguments[8],
              )),
                (r = a.XYWHRect(
                  arguments[1],
                  arguments[2],
                  arguments[3],
                  arguments[4],
                )));
            else
              throw (
                "invalid number of args for drawImage, need 3, 5, or 9; got " +
                arguments.length
              );
            this.za.drawImageRect(f, r, p, l, !1);
            l.dispose();
          };
          this.ellipse = function (f, l, p, r, w, B, F, O) {
            X(this.Da, f, l, p, r, w, B, F, O);
          };
          this.yb = function () {
            var f = this.Ba.copy();
            f.setStyle(a.PaintStyle.Fill);
            if (k(this.Oa)) {
              var l = a.multiplyByAlpha(this.Oa, this.Xa);
              f.setColor(l);
            } else
              ((l = this.Oa.gb(this.Fa)),
                f.setColor(a.Color(0, 0, 0, this.Xa)),
                f.setShader(l));
            f.dispose = function () {
              this.delete();
            };
            return f;
          };
          this.fill = function (f, l) {
            if ("string" === typeof f) {
              l = f;
              var p = this.Da.snapshot();
            } else f && f.Wa && (p = f.Wa());
            f || (p = this.Da.snapshot());
            if ("evenodd" === l) p.setFillType(a.FillType.EvenOdd);
            else {
              if ("nonzero" !== l && l) throw "invalid fill rule";
              p.setFillType(a.FillType.Winding);
            }
            f = this.yb();
            if ((l = this.lb(f)))
              (this.za.save(),
                this.eb(),
                this.za.drawPath(p, l),
                this.za.restore(),
                l.dispose());
            this.za.drawPath(p, f);
            f.dispose();
            p.delete();
          };
          this.fillRect = function (f, l, p, r) {
            var w = this.yb(),
              B = this.lb(w);
            B &&
              (this.za.save(),
              this.eb(),
              this.za.drawRect(a.XYWHRect(f, l, p, r), B),
              this.za.restore(),
              B.dispose());
            this.za.drawRect(a.XYWHRect(f, l, p, r), w);
            w.dispose();
          };
          this.fillText = function (f, l, p) {
            var r = this.yb();
            f = a.TextBlob.MakeFromText(f, this.$a);
            var w = this.lb(r);
            w &&
              (this.za.save(),
              this.eb(),
              this.za.drawTextBlob(f, l, p, w),
              this.za.restore(),
              w.dispose());
            this.za.drawTextBlob(f, l, p, r);
            f.delete();
            r.dispose();
          };
          this.getImageData = function (f, l, p, r) {
            return (f = this.za.readPixels(f, l, {
              width: p,
              height: r,
              colorType: a.ColorType.RGBA_8888,
              alphaType: a.AlphaType.Unpremul,
              colorSpace: a.ColorSpace.SRGB,
            }))
              ? new H(new Uint8ClampedArray(f.buffer), p, r)
              : null;
          };
          this.getLineDash = function () {
            return this.hb.slice();
          };
          this.Kb = function (f) {
            var l = a.Matrix.invert(this.Fa);
            a.Matrix.mapPoints(l, f);
            return f;
          };
          this.isPointInPath = function (f, l, p) {
            var r = arguments;
            if (3 === r.length) var w = this.Da.snapshot();
            else if (4 === r.length)
              ((w = r[0].copy()), (f = r[1]), (l = r[2]), (p = r[3]));
            else throw "invalid arg count, need 3 or 4, got " + r.length;
            if (!isFinite(f) || !isFinite(l)) return (w.delete(), !1);
            p = p || "nonzero";
            if ("nonzero" !== p && "evenodd" !== p) return (w.delete(), !1);
            r = this.Kb([f, l]);
            f = r[0];
            l = r[1];
            w.setFillType(
              "nonzero" === p ? a.FillType.Winding : a.FillType.EvenOdd,
            );
            r = w.contains(f, l);
            w.delete();
            return r;
          };
          this.isPointInStroke = function (f, l) {
            var p = arguments;
            if (2 === p.length) var r = this.Da.snapshot();
            else if (3 === p.length)
              ((r = p[0].copy()), (f = p[1]), (l = p[2]));
            else throw "invalid arg count, need 2 or 3, got " + p.length;
            if (!isFinite(f) || !isFinite(l)) return (r.delete(), !1);
            p = this.Kb([f, l]);
            f = p[0];
            l = p[1];
            r.setFillType(a.FillType.Winding);
            p = r.makeStroked({
              width: this.lineWidth,
              miter_limit: this.miterLimit,
              cap: this.Ba.getStrokeCap(),
              join: this.Ba.getStrokeJoin(),
              precision: 0.3,
            });
            var w = p.contains(f, l);
            p.delete();
            r.delete();
            return w;
          };
          this.lineTo = function (f, l) {
            ea(this.Da, f, l);
          };
          this.measureText = function (f) {
            f = this.$a.getGlyphIDs(f);
            f = this.$a.getGlyphWidths(f);
            let l = 0;
            for (const p of f) l += p;
            return { width: l };
          };
          this.moveTo = function (f, l) {
            var p = this.Da;
            c([f, l]) && p.moveTo(f, l);
          };
          this.putImageData = function (f, l, p, r, w, B, F) {
            if (c([l, p, r, w, B, F]))
              if (void 0 === r)
                this.za.writePixels(f.data, f.width, f.height, l, p);
              else if (
                ((r = r || 0),
                (w = w || 0),
                (B = B || f.width),
                (F = F || f.height),
                0 > B && ((r += B), (B = Math.abs(B))),
                0 > F && ((w += F), (F = Math.abs(F))),
                0 > r && ((B += r), (r = 0)),
                0 > w && ((F += w), (w = 0)),
                !(0 >= B || 0 >= F))
              ) {
                f = a.MakeImage(
                  {
                    width: f.width,
                    height: f.height,
                    alphaType: a.AlphaType.Unpremul,
                    colorType: a.ColorType.RGBA_8888,
                    colorSpace: a.ColorSpace.SRGB,
                  },
                  f.data,
                  4 * f.width,
                );
                var O = a.XYWHRect(r, w, B, F);
                l = a.XYWHRect(l + r, p + w, B, F);
                p = a.Matrix.invert(this.Fa);
                this.za.save();
                this.za.concat(p);
                this.za.drawImageRect(f, O, l, null, !1);
                this.za.restore();
                f.delete();
              }
          };
          this.quadraticCurveTo = function (f, l, p, r) {
            var w = this.Da;
            c([f, l, p, r]) &&
              (w.isEmpty() && w.moveTo(f, l), w.quadTo(f, l, p, r));
          };
          this.rect = function (f, l, p, r) {
            var w = this.Da;
            f = a.XYWHRect(f, l, p, r);
            c(f) && w.addRect(f);
          };
          this.resetTransform = function () {
            this.Da.transform(this.Fa);
            var f = a.Matrix.invert(this.Fa);
            this.za.concat(f);
            this.Fa = this.za.getTotalMatrix();
          };
          this.restore = function () {
            var f = this.Jb.pop();
            if (f) {
              var l = a.Matrix.multiply(this.Fa, a.Matrix.invert(f.Zb));
              this.Da.transform(l);
              this.Ba.delete();
              this.Ba = f.mc;
              this.hb = f.kc;
              this.tb = f.Bc;
              this.Ua = f.Ac;
              this.Oa = f.fs;
              this.jb = f.yc;
              this.kb = f.zc;
              this.ib = f.qc;
              this.sb = f.xc;
              this.Xa = f.ga;
              this.Aa = f.cc;
              this.rb = f.lc;
              this.zb = f.bc;
              this.za.restore();
              this.Fa = this.za.getTotalMatrix();
            }
          };
          this.rotate = function (f) {
            if (isFinite(f)) {
              var l = a.Matrix.rotated(-f);
              this.Da.transform(l);
              this.za.rotate((f / Math.PI) * 180, 0, 0);
              this.Fa = this.za.getTotalMatrix();
            }
          };
          this.save = function () {
            if (this.Oa.fb) {
              var f = this.Oa.fb();
              this.ob.push(f);
            } else f = this.Oa;
            if (this.Ua.fb) {
              var l = this.Ua.fb();
              this.ob.push(l);
            } else l = this.Ua;
            this.Jb.push({
              Zb: this.Fa.slice(),
              kc: this.hb.slice(),
              Bc: this.tb,
              Ac: l,
              fs: f,
              yc: this.jb,
              zc: this.kb,
              qc: this.ib,
              xc: this.sb,
              ga: this.Xa,
              lc: this.rb,
              cc: this.Aa,
              mc: this.Ba.copy(),
              bc: this.zb,
            });
            this.za.save();
          };
          this.scale = function (f, l) {
            if (c(arguments)) {
              var p = a.Matrix.scaled(1 / f, 1 / l);
              this.Da.transform(p);
              this.za.scale(f, l);
              this.Fa = this.za.getTotalMatrix();
            }
          };
          this.setLineDash = function (f) {
            for (var l = 0; l < f.length; l++)
              if (!isFinite(f[l]) || 0 > f[l]) return;
            1 === f.length % 2 && Array.prototype.push.apply(f, f);
            this.hb = f;
          };
          this.setTransform = function (f, l, p, r, w, B) {
            c(arguments) &&
              (this.resetTransform(), this.transform(f, l, p, r, w, B));
          };
          this.eb = function () {
            var f = a.Matrix.invert(this.Fa);
            this.za.concat(f);
            this.za.concat(a.Matrix.translated(this.jb, this.kb));
            this.za.concat(this.Fa);
          };
          this.lb = function (f) {
            var l = a.multiplyByAlpha(this.sb, this.Xa);
            if (!a.getColorComponents(l)[3] || !(this.ib || this.kb || this.jb))
              return null;
            f = f.copy();
            f.setColor(l);
            var p = a.MaskFilter.MakeBlur(a.BlurStyle.Normal, this.ib / 2, !1);
            f.setMaskFilter(p);
            f.dispose = function () {
              p.delete();
              this.delete();
            };
            return f;
          };
          this.Eb = function () {
            var f = this.Ba.copy();
            f.setStyle(a.PaintStyle.Stroke);
            if (k(this.Ua)) {
              var l = a.multiplyByAlpha(this.Ua, this.Xa);
              f.setColor(l);
            } else
              ((l = this.Ua.gb(this.Fa)),
                f.setColor(a.Color(0, 0, 0, this.Xa)),
                f.setShader(l));
            f.setStrokeWidth(this.tb);
            if (this.hb.length) {
              var p = a.PathEffect.MakeDash(this.hb, this.rb);
              f.setPathEffect(p);
            }
            f.dispose = function () {
              p && p.delete();
              this.delete();
            };
            return f;
          };
          this.stroke = function (f) {
            f = f ? f.Wa() : this.Da.snapshot();
            var l = this.Eb(),
              p = this.lb(l);
            p &&
              (this.za.save(),
              this.eb(),
              this.za.drawPath(f, p),
              this.za.restore(),
              p.dispose());
            this.za.drawPath(f, l);
            f.delete();
            l.dispose();
          };
          this.strokeRect = function (f, l, p, r) {
            var w = this.Eb(),
              B = this.lb(w);
            B &&
              (this.za.save(),
              this.eb(),
              this.za.drawRect(a.XYWHRect(f, l, p, r), B),
              this.za.restore(),
              B.dispose());
            this.za.drawRect(a.XYWHRect(f, l, p, r), w);
            w.dispose();
          };
          this.strokeText = function (f, l, p) {
            var r = this.Eb();
            f = a.TextBlob.MakeFromText(f, this.$a);
            var w = this.lb(r);
            w &&
              (this.za.save(),
              this.eb(),
              this.za.drawTextBlob(f, l, p, w),
              this.za.restore(),
              w.dispose());
            this.za.drawTextBlob(f, l, p, r);
            f.delete();
            r.dispose();
          };
          this.translate = function (f, l) {
            if (c(arguments)) {
              var p = a.Matrix.translated(-f, -l);
              this.Da.transform(p);
              this.za.translate(f, l);
              this.Fa = this.za.getTotalMatrix();
            }
          };
          this.transform = function (f, l, p, r, w, B) {
            f = [f, p, w, l, r, B, 0, 0, 1];
            l = a.Matrix.invert(f);
            this.Da.transform(l);
            this.za.concat(f);
            this.Fa = this.za.getTotalMatrix();
          };
          this.addHitRegion = function () {};
          this.clearHitRegions = function () {};
          this.drawFocusIfNeeded = function () {};
          this.removeHitRegion = function () {};
          this.scrollPathIntoView = function () {};
          Object.defineProperty(this, "canvas", { value: null, writable: !1 });
        }
        function z(A, f) {
          this.Fb = A;
          this.Ub = !1 !== f;
          this.Ya = new q(A.getCanvas());
          this.Ab = [];
          this.decodeImage = function (l) {
            l = a.MakeImageFromEncoded(l);
            if (!l) throw "Invalid input";
            this.Ab.push(l);
            return new C(l);
          };
          this.loadFont = function (l, p) {
            l = a.Typeface.MakeTypefaceFromData(l);
            if (!l) return null;
            this.Ab.push(l);
            var r =
              (p.style || "normal") +
              "|" +
              (p.variant || "normal") +
              "|" +
              (p.weight || "normal");
            p = p.family;
            m();
            fa[p] || (fa[p] = { "*": l });
            fa[p][r] = l;
          };
          this.makePath2D = function (l) {
            l = new ya(l);
            this.Ab.push(l.Wa());
            return l;
          };
          this.getContext = function (l) {
            return "2d" === l ? this.Ya : null;
          };
          this.toDataURL = function (l, p) {
            this.Fb.flush();
            var r = this.Fb.makeImageSnapshot();
            if (r) {
              l = l || "image/png";
              var w = a.ImageFormat.PNG;
              "image/jpeg" === l && (w = a.ImageFormat.JPEG);
              if ((p = r.encodeToBytes(w, p || 0.92))) {
                r.delete();
                l = "data:" + l + ";base64,";
                if ("undefined" !== typeof Buffer)
                  p = Buffer.from(p).toString("base64");
                else {
                  r = 0;
                  w = p.length;
                  for (var B = "", F; r < w;)
                    ((F = p.slice(r, Math.min(r + 32768, w))),
                      (B += String.fromCharCode.apply(null, F)),
                      (r += 32768));
                  p = btoa(B);
                }
                return l + p;
              }
            }
          };
          this.dispose = function () {
            this.Ya.Za();
            this.Ab.forEach(function (l) {
              l.delete();
            });
            this.Ub && this.Fb.dispose();
          };
        }
        function C(A) {
          this.width = A.width();
          this.height = A.height();
          this.naturalWidth = this.width;
          this.naturalHeight = this.height;
          this.Nb = function () {
            return A;
          };
        }
        function H(A, f, l) {
          if (!f || 0 === l)
            throw new TypeError(
              "invalid dimensions, width and height must be non-zero",
            );
          if (A.length % 4) throw new TypeError("arr must be a multiple of 4");
          l = l || A.length / (4 * f);
          Object.defineProperty(this, "data", { value: A, writable: !1 });
          Object.defineProperty(this, "height", { value: l, writable: !1 });
          Object.defineProperty(this, "width", { value: f, writable: !1 });
        }
        function G(A, f, l, p) {
          this.Ia = null;
          this.Sa = [];
          this.Ka = [];
          this.addColorStop = function (r, w) {
            if (0 > r || 1 < r || !isFinite(r))
              throw "offset must be between 0 and 1 inclusively";
            w = e(w);
            var B = this.Ka.indexOf(r);
            if (-1 !== B) this.Sa[B] = w;
            else {
              for (B = 0; B < this.Ka.length && !(this.Ka[B] > r); B++);
              this.Ka.splice(B, 0, r);
              this.Sa.splice(B, 0, w);
            }
          };
          this.fb = function () {
            var r = new G(A, f, l, p);
            r.Sa = this.Sa.slice();
            r.Ka = this.Ka.slice();
            return r;
          };
          this.Za = function () {
            this.Ia && (this.Ia.delete(), (this.Ia = null));
          };
          this.gb = function (r) {
            var w = [A, f, l, p];
            a.Matrix.mapPoints(r, w);
            r = w[0];
            var B = w[1],
              F = w[2];
            w = w[3];
            this.Za();
            return (this.Ia = a.Shader.MakeLinearGradient(
              [r, B],
              [F, w],
              this.Sa,
              this.Ka,
              a.TileMode.Clamp,
            ));
          };
        }
        function M(A, f, l, p, r, w) {
          if (c([f, l, p, r, w])) {
            if (0 > w) throw "radii cannot be negative";
            A.isEmpty() && A.moveTo(f, l);
            A.arcToTangent(f, l, p, r, w);
          }
        }
        function N(A, f, l, p, r, w, B) {
          B = ((B - w) / Math.PI) * 180;
          w = (w / Math.PI) * 180;
          f = a.LTRBRect(f - p, l - r, f + p, l + r);
          1e-5 > Math.abs(Math.abs(B) - 360)
            ? ((l = B / 2),
              A.arcToOval(f, w, l, !1),
              A.arcToOval(f, w + l, l, !1))
            : A.arcToOval(f, w, B, !1);
        }
        function X(A, f, l, p, r, w, B, F, O) {
          if (c([f, l, p, r, w, B, F])) {
            if (0 > p || 0 > r) throw "radii cannot be negative";
            var P = 2 * Math.PI,
              qa = B % P;
            0 > qa && (qa += P);
            var Ia = qa - B;
            B = qa;
            F += Ia;
            !O && F - B >= P
              ? (F = B + P)
              : O && B - F >= P
                ? (F = B - P)
                : !O && B > F
                  ? (F = B + (P - ((B - F) % P)))
                  : O && B < F && (F = B - (P - ((F - B) % P)));
            w
              ? ((O = a.Matrix.rotated(w, f, l)),
                (w = a.Matrix.rotated(-w, f, l)),
                A.transform(w),
                N(A, f, l, p, r, B, F),
                A.transform(O))
              : N(A, f, l, p, r, B, F);
          }
        }
        function ea(A, f, l) {
          c([f, l]) && (A.isEmpty() && A.moveTo(f, l), A.lineTo(f, l));
        }
        function ya(A) {
          this.Ma = new a.PathBuilder();
          "string" === typeof A
            ? ((A = a.Path.MakeFromSVGString(A)),
              this.Ma.addPath(A),
              A.delete())
            : A && A.Wa && ((A = A.Wa()), this.Ma.addPath(A), A.delete());
          this.Wa = function () {
            return this.Ma.snapshot();
          };
          this.addPath = function (f, l) {
            l ||= { a: 1, c: 0, e: 0, b: 0, d: 1, f: 0 };
            f = f.Wa();
            this.Ma.addPath(f, [l.a, l.c, l.e, l.b, l.d, l.f]);
            f.delete();
          };
          this.arc = function (f, l, p, r, w, B) {
            X(this.Ma, f, l, p, p, 0, r, w, B);
          };
          this.arcTo = function (f, l, p, r, w) {
            M(this.Ma, f, l, p, r, w);
          };
          this.bezierCurveTo = function (f, l, p, r, w, B) {
            var F = this.Ma;
            c([f, l, p, r, w, B]) &&
              (F.isEmpty() && F.moveTo(f, l), F.cubicTo(f, l, p, r, w, B));
          };
          this.closePath = function () {
            var f = this.Ma;
            f.isEmpty() || (1 != f.countPoints() && f.close());
          };
          this.ellipse = function (f, l, p, r, w, B, F, O) {
            X(this.Ma, f, l, p, r, w, B, F, O);
          };
          this.lineTo = function (f, l) {
            ea(this.Ma, f, l);
          };
          this.moveTo = function (f, l) {
            var p = this.Ma;
            c([f, l]) && p.moveTo(f, l);
          };
          this.quadraticCurveTo = function (f, l, p, r) {
            var w = this.Ma;
            c([f, l, p, r]) &&
              (w.isEmpty() && w.moveTo(f, l), w.quadTo(f, l, p, r));
          };
          this.rect = function (f, l, p, r) {
            var w = this.Ma;
            f = a.XYWHRect(f, l, p, r);
            c(f) && w.addRect(f);
          };
        }
        function ta(A, f) {
          this.Ia = null;
          A instanceof C && (A = A.Nb());
          this.Tb = A;
          this._transform = a.Matrix.identity();
          "" === f && (f = "repeat");
          switch (f) {
            case "repeat-x":
              this.mb = a.TileMode.Repeat;
              this.nb = a.TileMode.Decal;
              break;
            case "repeat-y":
              this.mb = a.TileMode.Decal;
              this.nb = a.TileMode.Repeat;
              break;
            case "repeat":
              this.nb = this.mb = a.TileMode.Repeat;
              break;
            case "no-repeat":
              this.nb = this.mb = a.TileMode.Decal;
              break;
            default:
              throw "invalid repetition mode " + f;
          }
          this.setTransform = function (l) {
            l = [l.a, l.c, l.e, l.b, l.d, l.f, 0, 0, 1];
            c(l) && (this._transform = l);
          };
          this.fb = function () {
            var l = new ta();
            l.mb = this.mb;
            l.nb = this.nb;
            return l;
          };
          this.Za = function () {
            this.Ia && (this.Ia.delete(), (this.Ia = null));
          };
          this.gb = function () {
            this.Za();
            return (this.Ia = this.Tb.makeShaderCubic(
              this.mb,
              this.nb,
              1 / 3,
              1 / 3,
              this._transform,
            ));
          };
        }
        function ua(A, f, l, p, r, w) {
          this.Ia = null;
          this.Sa = [];
          this.Ka = [];
          this.addColorStop = function (B, F) {
            if (0 > B || 1 < B || !isFinite(B))
              throw "offset must be between 0 and 1 inclusively";
            F = e(F);
            var O = this.Ka.indexOf(B);
            if (-1 !== O) this.Sa[O] = F;
            else {
              for (O = 0; O < this.Ka.length && !(this.Ka[O] > B); O++);
              this.Ka.splice(O, 0, B);
              this.Sa.splice(O, 0, F);
            }
          };
          this.fb = function () {
            var B = new ua(A, f, l, p, r, w);
            B.Sa = this.Sa.slice();
            B.Ka = this.Ka.slice();
            return B;
          };
          this.Za = function () {
            this.Ia && (this.Ia.delete(), (this.Ia = null));
          };
          this.gb = function (B) {
            var F = [A, f, p, r];
            a.Matrix.mapPoints(B, F);
            var O = F[0],
              P = F[1],
              qa = F[2];
            F = F[3];
            var Ia = (Math.abs(B[0]) + Math.abs(B[4])) / 2;
            B = l * Ia;
            Ia *= w;
            this.Za();
            return (this.Ia = a.Shader.MakeTwoPointConicalGradient(
              [O, P],
              B,
              [qa, F],
              Ia,
              this.Sa,
              this.Ka,
              a.TileMode.Clamp,
            ));
          };
        }
        a._testing = {};
        var za = {
          aliceblue: Float32Array.of(0.941, 0.973, 1, 1),
          antiquewhite: Float32Array.of(0.98, 0.922, 0.843, 1),
          aqua: Float32Array.of(0, 1, 1, 1),
          aquamarine: Float32Array.of(0.498, 1, 0.831, 1),
          azure: Float32Array.of(0.941, 1, 1, 1),
          beige: Float32Array.of(0.961, 0.961, 0.863, 1),
          bisque: Float32Array.of(1, 0.894, 0.769, 1),
          black: Float32Array.of(0, 0, 0, 1),
          blanchedalmond: Float32Array.of(1, 0.922, 0.804, 1),
          blue: Float32Array.of(0, 0, 1, 1),
          blueviolet: Float32Array.of(0.541, 0.169, 0.886, 1),
          brown: Float32Array.of(0.647, 0.165, 0.165, 1),
          burlywood: Float32Array.of(0.871, 0.722, 0.529, 1),
          cadetblue: Float32Array.of(0.373, 0.62, 0.627, 1),
          chartreuse: Float32Array.of(0.498, 1, 0, 1),
          chocolate: Float32Array.of(0.824, 0.412, 0.118, 1),
          coral: Float32Array.of(1, 0.498, 0.314, 1),
          cornflowerblue: Float32Array.of(0.392, 0.584, 0.929, 1),
          cornsilk: Float32Array.of(1, 0.973, 0.863, 1),
          crimson: Float32Array.of(0.863, 0.078, 0.235, 1),
          cyan: Float32Array.of(0, 1, 1, 1),
          darkblue: Float32Array.of(0, 0, 0.545, 1),
          darkcyan: Float32Array.of(0, 0.545, 0.545, 1),
          darkgoldenrod: Float32Array.of(0.722, 0.525, 0.043, 1),
          darkgray: Float32Array.of(0.663, 0.663, 0.663, 1),
          darkgreen: Float32Array.of(0, 0.392, 0, 1),
          darkgrey: Float32Array.of(0.663, 0.663, 0.663, 1),
          darkkhaki: Float32Array.of(0.741, 0.718, 0.42, 1),
          darkmagenta: Float32Array.of(0.545, 0, 0.545, 1),
          darkolivegreen: Float32Array.of(0.333, 0.42, 0.184, 1),
          darkorange: Float32Array.of(1, 0.549, 0, 1),
          darkorchid: Float32Array.of(0.6, 0.196, 0.8, 1),
          darkred: Float32Array.of(0.545, 0, 0, 1),
          darksalmon: Float32Array.of(0.914, 0.588, 0.478, 1),
          darkseagreen: Float32Array.of(0.561, 0.737, 0.561, 1),
          darkslateblue: Float32Array.of(0.282, 0.239, 0.545, 1),
          darkslategray: Float32Array.of(0.184, 0.31, 0.31, 1),
          darkslategrey: Float32Array.of(0.184, 0.31, 0.31, 1),
          darkturquoise: Float32Array.of(0, 0.808, 0.82, 1),
          darkviolet: Float32Array.of(0.58, 0, 0.827, 1),
          deeppink: Float32Array.of(1, 0.078, 0.576, 1),
          deepskyblue: Float32Array.of(0, 0.749, 1, 1),
          dimgray: Float32Array.of(0.412, 0.412, 0.412, 1),
          dimgrey: Float32Array.of(0.412, 0.412, 0.412, 1),
          dodgerblue: Float32Array.of(0.118, 0.565, 1, 1),
          firebrick: Float32Array.of(0.698, 0.133, 0.133, 1),
          floralwhite: Float32Array.of(1, 0.98, 0.941, 1),
          forestgreen: Float32Array.of(0.133, 0.545, 0.133, 1),
          fuchsia: Float32Array.of(1, 0, 1, 1),
          gainsboro: Float32Array.of(0.863, 0.863, 0.863, 1),
          ghostwhite: Float32Array.of(0.973, 0.973, 1, 1),
          gold: Float32Array.of(1, 0.843, 0, 1),
          goldenrod: Float32Array.of(0.855, 0.647, 0.125, 1),
          gray: Float32Array.of(0.502, 0.502, 0.502, 1),
          green: Float32Array.of(0, 0.502, 0, 1),
          greenyellow: Float32Array.of(0.678, 1, 0.184, 1),
          grey: Float32Array.of(0.502, 0.502, 0.502, 1),
          honeydew: Float32Array.of(0.941, 1, 0.941, 1),
          hotpink: Float32Array.of(1, 0.412, 0.706, 1),
          indianred: Float32Array.of(0.804, 0.361, 0.361, 1),
          indigo: Float32Array.of(0.294, 0, 0.51, 1),
          ivory: Float32Array.of(1, 1, 0.941, 1),
          khaki: Float32Array.of(0.941, 0.902, 0.549, 1),
          lavender: Float32Array.of(0.902, 0.902, 0.98, 1),
          lavenderblush: Float32Array.of(1, 0.941, 0.961, 1),
          lawngreen: Float32Array.of(0.486, 0.988, 0, 1),
          lemonchiffon: Float32Array.of(1, 0.98, 0.804, 1),
          lightblue: Float32Array.of(0.678, 0.847, 0.902, 1),
          lightcoral: Float32Array.of(0.941, 0.502, 0.502, 1),
          lightcyan: Float32Array.of(0.878, 1, 1, 1),
          lightgoldenrodyellow: Float32Array.of(0.98, 0.98, 0.824, 1),
          lightgray: Float32Array.of(0.827, 0.827, 0.827, 1),
          lightgreen: Float32Array.of(0.565, 0.933, 0.565, 1),
          lightgrey: Float32Array.of(0.827, 0.827, 0.827, 1),
          lightpink: Float32Array.of(1, 0.714, 0.757, 1),
          lightsalmon: Float32Array.of(1, 0.627, 0.478, 1),
          lightseagreen: Float32Array.of(0.125, 0.698, 0.667, 1),
          lightskyblue: Float32Array.of(0.529, 0.808, 0.98, 1),
          lightslategray: Float32Array.of(0.467, 0.533, 0.6, 1),
          lightslategrey: Float32Array.of(0.467, 0.533, 0.6, 1),
          lightsteelblue: Float32Array.of(0.69, 0.769, 0.871, 1),
          lightyellow: Float32Array.of(1, 1, 0.878, 1),
          lime: Float32Array.of(0, 1, 0, 1),
          limegreen: Float32Array.of(0.196, 0.804, 0.196, 1),
          linen: Float32Array.of(0.98, 0.941, 0.902, 1),
          magenta: Float32Array.of(1, 0, 1, 1),
          maroon: Float32Array.of(0.502, 0, 0, 1),
          mediumaquamarine: Float32Array.of(0.4, 0.804, 0.667, 1),
          mediumblue: Float32Array.of(0, 0, 0.804, 1),
          mediumorchid: Float32Array.of(0.729, 0.333, 0.827, 1),
          mediumpurple: Float32Array.of(0.576, 0.439, 0.859, 1),
          mediumseagreen: Float32Array.of(0.235, 0.702, 0.443, 1),
          mediumslateblue: Float32Array.of(0.482, 0.408, 0.933, 1),
          mediumspringgreen: Float32Array.of(0, 0.98, 0.604, 1),
          mediumturquoise: Float32Array.of(0.282, 0.82, 0.8, 1),
          mediumvioletred: Float32Array.of(0.78, 0.082, 0.522, 1),
          midnightblue: Float32Array.of(0.098, 0.098, 0.439, 1),
          mintcream: Float32Array.of(0.961, 1, 0.98, 1),
          mistyrose: Float32Array.of(1, 0.894, 0.882, 1),
          moccasin: Float32Array.of(1, 0.894, 0.71, 1),
          navajowhite: Float32Array.of(1, 0.871, 0.678, 1),
          navy: Float32Array.of(0, 0, 0.502, 1),
          oldlace: Float32Array.of(0.992, 0.961, 0.902, 1),
          olive: Float32Array.of(0.502, 0.502, 0, 1),
          olivedrab: Float32Array.of(0.42, 0.557, 0.137, 1),
          orange: Float32Array.of(1, 0.647, 0, 1),
          orangered: Float32Array.of(1, 0.271, 0, 1),
          orchid: Float32Array.of(0.855, 0.439, 0.839, 1),
          palegoldenrod: Float32Array.of(0.933, 0.91, 0.667, 1),
          palegreen: Float32Array.of(0.596, 0.984, 0.596, 1),
          paleturquoise: Float32Array.of(0.686, 0.933, 0.933, 1),
          palevioletred: Float32Array.of(0.859, 0.439, 0.576, 1),
          papayawhip: Float32Array.of(1, 0.937, 0.835, 1),
          peachpuff: Float32Array.of(1, 0.855, 0.725, 1),
          peru: Float32Array.of(0.804, 0.522, 0.247, 1),
          pink: Float32Array.of(1, 0.753, 0.796, 1),
          plum: Float32Array.of(0.867, 0.627, 0.867, 1),
          powderblue: Float32Array.of(0.69, 0.878, 0.902, 1),
          purple: Float32Array.of(0.502, 0, 0.502, 1),
          rebeccapurple: Float32Array.of(0.4, 0.2, 0.6, 1),
          red: Float32Array.of(1, 0, 0, 1),
          rosybrown: Float32Array.of(0.737, 0.561, 0.561, 1),
          royalblue: Float32Array.of(0.255, 0.412, 0.882, 1),
          saddlebrown: Float32Array.of(0.545, 0.271, 0.075, 1),
          salmon: Float32Array.of(0.98, 0.502, 0.447, 1),
          sandybrown: Float32Array.of(0.957, 0.643, 0.376, 1),
          seagreen: Float32Array.of(0.18, 0.545, 0.341, 1),
          seashell: Float32Array.of(1, 0.961, 0.933, 1),
          sienna: Float32Array.of(0.627, 0.322, 0.176, 1),
          silver: Float32Array.of(0.753, 0.753, 0.753, 1),
          skyblue: Float32Array.of(0.529, 0.808, 0.922, 1),
          slateblue: Float32Array.of(0.416, 0.353, 0.804, 1),
          slategray: Float32Array.of(0.439, 0.502, 0.565, 1),
          slategrey: Float32Array.of(0.439, 0.502, 0.565, 1),
          snow: Float32Array.of(1, 0.98, 0.98, 1),
          springgreen: Float32Array.of(0, 1, 0.498, 1),
          steelblue: Float32Array.of(0.275, 0.51, 0.706, 1),
          tan: Float32Array.of(0.824, 0.706, 0.549, 1),
          teal: Float32Array.of(0, 0.502, 0.502, 1),
          thistle: Float32Array.of(0.847, 0.749, 0.847, 1),
          tomato: Float32Array.of(1, 0.388, 0.278, 1),
          transparent: Float32Array.of(0, 0, 0, 0),
          turquoise: Float32Array.of(0.251, 0.878, 0.816, 1),
          violet: Float32Array.of(0.933, 0.51, 0.933, 1),
          wheat: Float32Array.of(0.961, 0.871, 0.702, 1),
          white: Float32Array.of(1, 1, 1, 1),
          whitesmoke: Float32Array.of(0.961, 0.961, 0.961, 1),
          yellow: Float32Array.of(1, 1, 0, 1),
          yellowgreen: Float32Array.of(0.604, 0.804, 0.196, 1),
        };
        a._testing.parseColor = e;
        a._testing.colorToString = b;
        var Aa = RegExp(
            "(italic|oblique|normal|)\\s*(small-caps|normal|)\\s*(bold|bolder|lighter|[1-9]00|normal|)\\s*([\\d\\.]+)(px|pt|pc|in|cm|mm|%|em|ex|ch|rem|q)(.+)",
          ),
          fa;
        a._testing.parseFontString = g;
        a.MakeCanvas = function (A, f) {
          return (A = a.MakeSurface(A, f)) ? new z(A, !0) : null;
        };
        a.MakeCanvasFromSurface = function (A) {
          return A ? new z(A, !1) : null;
        };
        a.ImageData = function () {
          if (2 === arguments.length) {
            var A = arguments[0],
              f = arguments[1];
            return new H(new Uint8ClampedArray(4 * A * f), A, f);
          }
          if (3 === arguments.length) {
            var l = arguments[0];
            if (l.prototype.constructor !== Uint8ClampedArray)
              throw new TypeError("bytes must be given as a Uint8ClampedArray");
            A = arguments[1];
            f = arguments[2];
            if (l % 4)
              throw new TypeError("bytes must be given in a multiple of 4");
            if (l % A) throw new TypeError("bytes must divide evenly by width");
            if (f && f !== l / (4 * A))
              throw new TypeError("invalid height given");
            return new H(l, A, l / (4 * A));
          }
          throw new TypeError(
            "invalid number of arguments - takes 2 or 3, saw " +
              arguments.length,
          );
        };
      })();
    })(K);
    var oa = "./this.program",
      pa = (a, d) => {
        throw d;
      },
      ra = "",
      sa,
      va;
    if (la) {
      var fs = require("fs");
      require("path");
      ra = __dirname + "/";
      va = (a) => {
        a = Ca(a) ? new URL(a) : a;
        return fs.readFileSync(a);
      };
      sa = async (a) => {
        a = Ca(a) ? new URL(a) : a;
        return fs.readFileSync(a, void 0);
      };
      1 < process.argv.length && (oa = process.argv[1].replace(/\\/g, "/"));
      process.argv.slice(2);
      pa = (a, d) => {
        process.exitCode = a;
        throw d;
      };
    } else if (da || ha)
      (ha
        ? (ra = self.location.href)
        : "undefined" != typeof document &&
          document.currentScript &&
          (ra = document.currentScript.src),
        _scriptName && (ra = _scriptName),
        ra.startsWith("blob:")
          ? (ra = "")
          : (ra = ra.slice(0, ra.replace(/[?#].*/, "").lastIndexOf("/") + 1)),
        ha &&
          (va = (a) => {
            var d = new XMLHttpRequest();
            d.open("GET", a, !1);
            d.responseType = "arraybuffer";
            d.send(null);
            return new Uint8Array(d.response);
          }),
        (sa = async (a) => {
          if (Ca(a))
            return new Promise((h, k) => {
              var n = new XMLHttpRequest();
              n.open("GET", a, !0);
              n.responseType = "arraybuffer";
              n.onload = () => {
                200 == n.status || (0 == n.status && n.response)
                  ? h(n.response)
                  : k(n.status);
              };
              n.onerror = k;
              n.send(null);
            });
          var d = await fetch(a, { credentials: "same-origin" });
          if (d.ok) return d.arrayBuffer();
          throw Error(d.status + " : " + d.url);
        }));
    var Da = console.log.bind(console),
      Ea = console.error.bind(console),
      Fa,
      Ja = !1,
      Ka,
      Ma,
      Na,
      Oa,
      Pa,
      L,
      Qa,
      Ra,
      Sa,
      Ta,
      Ca = (a) => a.startsWith("file://");
    function Wa() {
      var a = Fa.buffer;
      Ka = new Int8Array(a);
      Na = new Int16Array(a);
      K.HEAPU8 = Ma = new Uint8Array(a);
      K.HEAPU16 = Oa = new Uint16Array(a);
      K.HEAP32 = Pa = new Int32Array(a);
      K.HEAPU32 = L = new Uint32Array(a);
      K.HEAPF32 = Qa = new Float32Array(a);
      Ta = new Float64Array(a);
      Ra = new BigInt64Array(a);
      Sa = new BigUint64Array(a);
    }
    var Xa = 0,
      Ya = null;
    function Za(a) {
      a = "Aborted(" + a + ")";
      Ea(a);
      Ja = !0;
      a = new WebAssembly.RuntimeError(
        a + ". Build with -sASSERTIONS for more info.",
      );
      ba(a);
      throw a;
    }
    var $a;
    async function ab(a) {
      try {
        var d = await sa(a);
        return new Uint8Array(d);
      } catch {}
      if (va) a = va(a);
      else throw "both async and sync fetching of the wasm failed";
      return a;
    }
    async function bb(a, d) {
      try {
        var h = await ab(a);
        return await WebAssembly.instantiate(h, d);
      } catch (k) {
        (Ea(`failed to asynchronously prepare wasm: ${k}`), Za(k));
      }
    }
    async function cb(a) {
      var d = $a;
      if (
        "function" == typeof WebAssembly.instantiateStreaming &&
        !Ca(d) &&
        !la
      )
        try {
          var h = fetch(d, { credentials: "same-origin" });
          return await WebAssembly.instantiateStreaming(h, a);
        } catch (k) {
          (Ea(`wasm streaming compile failed: ${k}`),
            Ea("falling back to ArrayBuffer instantiation"));
        }
      return bb(d, a);
    }
    class db {
      name = "ExitStatus";
      constructor(a) {
        this.message = `Program terminated with exit(${a})`;
        this.status = a;
      }
    }
    var eb = "undefined" != typeof TextDecoder ? new TextDecoder() : void 0,
      fb = (a, d = 0, h = NaN) => {
        var k = d + h;
        for (h = d; a[h] && !(h >= k);) ++h;
        if (16 < h - d && a.buffer && eb) return eb.decode(a.subarray(d, h));
        for (k = ""; d < h;) {
          var n = a[d++];
          if (n & 128) {
            var t = a[d++] & 63;
            if (192 == (n & 224)) k += String.fromCharCode(((n & 31) << 6) | t);
            else {
              var x = a[d++] & 63;
              n =
                224 == (n & 240)
                  ? ((n & 15) << 12) | (t << 6) | x
                  : ((n & 7) << 18) | (t << 12) | (x << 6) | (a[d++] & 63);
              65536 > n
                ? (k += String.fromCharCode(n))
                : ((n -= 65536),
                  (k += String.fromCharCode(
                    55296 | (n >> 10),
                    56320 | (n & 1023),
                  )));
            }
          } else k += String.fromCharCode(n);
        }
        return k;
      },
      gb = {},
      hb = (a) => {
        for (; a.length;) {
          var d = a.pop();
          a.pop()(d);
        }
      };
    function ib(a) {
      return this.fromWireType(L[a >> 2]);
    }
    var jb = {},
      kb = {},
      lb = {},
      mb = (K.InternalError = class extends Error {
        constructor(a) {
          super(a);
          this.name = "InternalError";
        }
      }),
      ub = (a, d, h) => {
        function k(v) {
          v = h(v);
          if (v.length !== a.length)
            throw new mb("Mismatched type converter count");
          for (var y = 0; y < a.length; ++y) tb(a[y], v[y]);
        }
        a.forEach((v) => (lb[v] = d));
        var n = Array(d.length),
          t = [],
          x = 0;
        d.forEach((v, y) => {
          kb.hasOwnProperty(v)
            ? (n[y] = kb[v])
            : (t.push(v),
              jb.hasOwnProperty(v) || (jb[v] = []),
              jb[v].push(() => {
                n[y] = kb[v];
                ++x;
                x === t.length && k(n);
              }));
        });
        0 === t.length && k(n);
      },
      vb = (a) => {
        if (null === a) return "null";
        var d = typeof a;
        return "object" === d || "array" === d || "function" === d
          ? a.toString()
          : "" + a;
      },
      wb,
      T = (a) => {
        for (var d = ""; Ma[a];) d += wb[Ma[a++]];
        return d;
      },
      U = (K.BindingError = class extends Error {
        constructor(a) {
          super(a);
          this.name = "BindingError";
        }
      });
    function xb(a, d, h = {}) {
      var k = d.name;
      if (!a)
        throw new U(`type "${k}" must have a positive integer typeid pointer`);
      if (kb.hasOwnProperty(a)) {
        if (h.jc) return;
        throw new U(`Cannot register type '${k}' twice`);
      }
      kb[a] = d;
      delete lb[a];
      jb.hasOwnProperty(a) &&
        ((d = jb[a]), delete jb[a], d.forEach((n) => n()));
    }
    function tb(a, d, h = {}) {
      return xb(a, d, h);
    }
    var yb = (a, d, h) => {
        switch (d) {
          case 1:
            return h ? (k) => Ka[k] : (k) => Ma[k];
          case 2:
            return h ? (k) => Na[k >> 1] : (k) => Oa[k >> 1];
          case 4:
            return h ? (k) => Pa[k >> 2] : (k) => L[k >> 2];
          case 8:
            return h ? (k) => Ra[k >> 3] : (k) => Sa[k >> 3];
          default:
            throw new TypeError(`invalid integer width (${d}): ${a}`);
        }
      },
      zb = (a) => {
        throw new U(a.ya.Ga.Ca.name + " instance already deleted");
      },
      Ab = !1,
      Bb = () => {},
      Cb = (a) => {
        if ("undefined" === typeof FinalizationRegistry)
          return ((Cb = (d) => d), a);
        Ab = new FinalizationRegistry((d) => {
          d = d.ya;
          --d.count.value;
          0 === d.count.value && (d.La ? d.Ra.Va(d.La) : d.Ga.Ca.Va(d.Ea));
        });
        Cb = (d) => {
          var h = d.ya;
          h.La && Ab.register(d, { ya: h }, d);
          return d;
        };
        Bb = (d) => {
          Ab.unregister(d);
        };
        return Cb(a);
      },
      Db = [];
    function Eb() {}
    var Fb = (a, d) => Object.defineProperty(d, "name", { value: a }),
      Gb = {},
      Hb = (a, d, h) => {
        if (void 0 === a[d].Ha) {
          var k = a[d];
          a[d] = function (...n) {
            if (!a[d].Ha.hasOwnProperty(n.length))
              throw new U(
                `Function '${h}' called with an invalid number of arguments (${n.length}) - expects one of (${a[d].Ha})!`,
              );
            return a[d].Ha[n.length].apply(this, n);
          };
          a[d].Ha = [];
          a[d].Ha[k.ab] = k;
        }
      },
      Ib = (a, d, h) => {
        if (K.hasOwnProperty(a)) {
          if (void 0 === h || (void 0 !== K[a].Ha && void 0 !== K[a].Ha[h]))
            throw new U(`Cannot register public name '${a}' twice`);
          Hb(K, a, a);
          if (K[a].Ha.hasOwnProperty(h))
            throw new U(
              `Cannot register multiple overloads of a function with the same number of arguments (${h})!`,
            );
          K[a].Ha[h] = d;
        } else ((K[a] = d), (K[a].ab = h));
      },
      Pb = (a) => {
        a = a.replace(/[^a-zA-Z0-9_]/g, "$");
        var d = a.charCodeAt(0);
        return 48 <= d && 57 >= d ? `_${a}` : a;
      };
    function Qb(a, d, h, k, n, t, x, v) {
      this.name = a;
      this.constructor = d;
      this.pb = h;
      this.Va = k;
      this.Na = n;
      this.dc = t;
      this.wb = x;
      this.$b = v;
      this.oc = [];
    }
    var Rb = (a, d, h) => {
      for (; d !== h;) {
        if (!d.wb)
          throw new U(
            `Expected null or instance of ${h.name}, got an instance of ${d.name}`,
          );
        a = d.wb(a);
        d = d.Na;
      }
      return a;
    };
    function Sb(a, d) {
      if (null === d) {
        if (this.Hb) throw new U(`null is not a valid ${this.name}`);
        return 0;
      }
      if (!d.ya) throw new U(`Cannot pass "${vb(d)}" as a ${this.name}`);
      if (!d.ya.Ea)
        throw new U(
          `Cannot pass deleted object as a pointer of type ${this.name}`,
        );
      return Rb(d.ya.Ea, d.ya.Ga.Ca, this.Ca);
    }
    function Tb(a, d) {
      if (null === d) {
        if (this.Hb) throw new U(`null is not a valid ${this.name}`);
        if (this.Cb) {
          var h = this.Ib();
          null !== a && a.push(this.Va, h);
          return h;
        }
        return 0;
      }
      if (!d || !d.ya) throw new U(`Cannot pass "${vb(d)}" as a ${this.name}`);
      if (!d.ya.Ea)
        throw new U(
          `Cannot pass deleted object as a pointer of type ${this.name}`,
        );
      if (!this.Bb && d.ya.Ga.Bb)
        throw new U(
          `Cannot convert argument of type ${d.ya.Ra ? d.ya.Ra.name : d.ya.Ga.name} to parameter type ${this.name}`,
        );
      h = Rb(d.ya.Ea, d.ya.Ga.Ca, this.Ca);
      if (this.Cb) {
        if (void 0 === d.ya.La)
          throw new U("Passing raw pointer to smart pointer is illegal");
        switch (this.wc) {
          case 0:
            if (d.ya.Ra === this) h = d.ya.La;
            else
              throw new U(
                `Cannot convert argument of type ${d.ya.Ra ? d.ya.Ra.name : d.ya.Ga.name} to parameter type ${this.name}`,
              );
            break;
          case 1:
            h = d.ya.La;
            break;
          case 2:
            if (d.ya.Ra === this) h = d.ya.La;
            else {
              var k = d.clone();
              h = this.pc(
                h,
                Ub(() => k["delete"]()),
              );
              null !== a && a.push(this.Va, h);
            }
            break;
          default:
            throw new U("Unsupporting sharing policy");
        }
      }
      return h;
    }
    function Vb(a, d) {
      if (null === d) {
        if (this.Hb) throw new U(`null is not a valid ${this.name}`);
        return 0;
      }
      if (!d.ya) throw new U(`Cannot pass "${vb(d)}" as a ${this.name}`);
      if (!d.ya.Ea)
        throw new U(
          `Cannot pass deleted object as a pointer of type ${this.name}`,
        );
      if (d.ya.Ga.Bb)
        throw new U(
          `Cannot convert argument of type ${d.ya.Ga.name} to parameter type ${this.name}`,
        );
      return Rb(d.ya.Ea, d.ya.Ga.Ca, this.Ca);
    }
    var Wb = (a, d, h) => {
        if (d === h) return a;
        if (void 0 === h.Na) return null;
        a = Wb(a, d, h.Na);
        return null === a ? null : h.$b(a);
      },
      Xb = {},
      Yb = (a, d) => {
        if (void 0 === d) throw new U("ptr should not be undefined");
        for (; a.Na;) ((d = a.wb(d)), (a = a.Na));
        return Xb[d];
      },
      Zb = (a, d) => {
        if (!d.Ga || !d.Ea)
          throw new mb("makeClassHandle requires ptr and ptrType");
        if (!!d.Ra !== !!d.La)
          throw new mb("Both smartPtrType and smartPtr must be specified");
        d.count = { value: 1 };
        return Cb(Object.create(a, { ya: { value: d, writable: !0 } }));
      };
    function $b(a, d, h, k, n, t, x, v, y, u, D) {
      this.name = a;
      this.Ca = d;
      this.Hb = h;
      this.Bb = k;
      this.Cb = n;
      this.nc = t;
      this.wc = x;
      this.Ob = v;
      this.Ib = y;
      this.pc = u;
      this.Va = D;
      n || void 0 !== d.Na
        ? (this.toWireType = Tb)
        : ((this.toWireType = k ? Sb : Vb), (this.Qa = null));
    }
    var ac = (a, d, h) => {
        if (!K.hasOwnProperty(a))
          throw new mb("Replacing nonexistent public symbol");
        void 0 !== K[a].Ha && void 0 !== h
          ? (K[a].Ha[h] = d)
          : ((K[a] = d), (K[a].ab = h));
      },
      Y,
      bc = (a, d) => {
        a = T(a);
        var h = Y.get(d);
        if ("function" != typeof h)
          throw new U(`unknown function pointer with signature ${a}: ${d}`);
        return h;
      };
    class cc extends Error {}
    var fc = (a) => {
        a = dc(a);
        var d = T(a);
        ec(a);
        return d;
      },
      gc = (a, d) => {
        function h(t) {
          n[t] ||
            kb[t] ||
            (lb[t] ? lb[t].forEach(h) : (k.push(t), (n[t] = !0)));
        }
        var k = [],
          n = {};
        d.forEach(h);
        throw new cc(`${a}: ` + k.map(fc).join([", "]));
      };
    function hc(a) {
      for (var d = 1; d < a.length; ++d)
        if (null !== a[d] && void 0 === a[d].Qa) return !0;
      return !1;
    }
    function ic(a, d, h, k, n) {
      var t = d.length;
      if (2 > t)
        throw new U(
          "argTypes array size mismatch! Must at least get return value and 'this' types!",
        );
      var x = null !== d[1] && null !== h,
        v = hc(d),
        y = "void" !== d[0].name,
        u = t - 2,
        D = Array(u),
        E = [],
        I = [];
      return Fb(a, function (...Q) {
        I.length = 0;
        E.length = x ? 2 : 1;
        E[0] = n;
        if (x) {
          var R = d[1].toWireType(I, this);
          E[1] = R;
        }
        for (var S = 0; S < u; ++S)
          ((D[S] = d[S + 2].toWireType(I, Q[S])), E.push(D[S]));
        Q = k(...E);
        if (v) hb(I);
        else
          for (S = x ? 1 : 2; S < d.length; S++) {
            var J = 1 === S ? R : D[S - 2];
            null !== d[S].Qa && d[S].Qa(J);
          }
        R = y ? d[0].fromWireType(Q) : void 0;
        return R;
      });
    }
    for (
      var jc = (a, d) => {
          for (var h = [], k = 0; k < a; k++) h.push(L[(d + 4 * k) >> 2]);
          return h;
        },
        kc = (a) => {
          a = a.trim();
          const d = a.indexOf("(");
          return -1 === d ? a : a.slice(0, d);
        },
        lc = [],
        mc = [],
        nc = (a) => {
          9 < a && 0 === --mc[a + 1] && ((mc[a] = void 0), lc.push(a));
        },
        oc = (a) => {
          if (!a) throw new U(`Cannot use deleted val. handle = ${a}`);
          return mc[a];
        },
        Ub = (a) => {
          switch (a) {
            case void 0:
              return 2;
            case null:
              return 4;
            case !0:
              return 6;
            case !1:
              return 8;
            default:
              const d = lc.pop() || mc.length;
              mc[d] = a;
              mc[d + 1] = 1;
              return d;
          }
        },
        rc = {
          name: "emscripten::val",
          fromWireType: (a) => {
            var d = oc(a);
            nc(a);
            return d;
          },
          toWireType: (a, d) => Ub(d),
          Pa: 8,
          readValueFromPointer: ib,
          Qa: null,
        },
        sc = (a, d, h) => {
          switch (d) {
            case 1:
              return h
                ? function (k) {
                    return this.fromWireType(Ka[k]);
                  }
                : function (k) {
                    return this.fromWireType(Ma[k]);
                  };
            case 2:
              return h
                ? function (k) {
                    return this.fromWireType(Na[k >> 1]);
                  }
                : function (k) {
                    return this.fromWireType(Oa[k >> 1]);
                  };
            case 4:
              return h
                ? function (k) {
                    return this.fromWireType(Pa[k >> 2]);
                  }
                : function (k) {
                    return this.fromWireType(L[k >> 2]);
                  };
            default:
              throw new TypeError(`invalid integer width (${d}): ${a}`);
          }
        },
        tc = (a, d) => {
          var h = kb[a];
          if (void 0 === h)
            throw ((a = `${d} has unknown type ${fc(a)}`), new U(a));
          return h;
        },
        uc = (a, d) => {
          switch (d) {
            case 4:
              return function (h) {
                return this.fromWireType(Qa[h >> 2]);
              };
            case 8:
              return function (h) {
                return this.fromWireType(Ta[h >> 3]);
              };
            default:
              throw new TypeError(`invalid float width (${d}): ${a}`);
          }
        },
        na = (a, d, h) => {
          var k = Ma;
          if (!(0 < h)) return 0;
          var n = d;
          h = d + h - 1;
          for (var t = 0; t < a.length; ++t) {
            var x = a.charCodeAt(t);
            if (55296 <= x && 57343 >= x) {
              var v = a.charCodeAt(++t);
              x = (65536 + ((x & 1023) << 10)) | (v & 1023);
            }
            if (127 >= x) {
              if (d >= h) break;
              k[d++] = x;
            } else {
              if (2047 >= x) {
                if (d + 1 >= h) break;
                k[d++] = 192 | (x >> 6);
              } else {
                if (65535 >= x) {
                  if (d + 2 >= h) break;
                  k[d++] = 224 | (x >> 12);
                } else {
                  if (d + 3 >= h) break;
                  k[d++] = 240 | (x >> 18);
                  k[d++] = 128 | ((x >> 12) & 63);
                }
                k[d++] = 128 | ((x >> 6) & 63);
              }
              k[d++] = 128 | (x & 63);
            }
          }
          k[d] = 0;
          return d - n;
        },
        ma = (a) => {
          for (var d = 0, h = 0; h < a.length; ++h) {
            var k = a.charCodeAt(h);
            127 >= k
              ? d++
              : 2047 >= k
                ? (d += 2)
                : 55296 <= k && 57343 >= k
                  ? ((d += 4), ++h)
                  : (d += 3);
          }
          return d;
        },
        vc =
          "undefined" != typeof TextDecoder
            ? new TextDecoder("utf-16le")
            : void 0,
        wc = (a, d) => {
          var h = a >> 1;
          for (var k = h + d / 2; !(h >= k) && Oa[h];) ++h;
          h <<= 1;
          if (32 < h - a && vc) return vc.decode(Ma.subarray(a, h));
          h = "";
          for (k = 0; !(k >= d / 2); ++k) {
            var n = Na[(a + 2 * k) >> 1];
            if (0 == n) break;
            h += String.fromCharCode(n);
          }
          return h;
        },
        xc = (a, d, h) => {
          h ??= 2147483647;
          if (2 > h) return 0;
          h -= 2;
          var k = d;
          h = h < 2 * a.length ? h / 2 : a.length;
          for (var n = 0; n < h; ++n)
            ((Na[d >> 1] = a.charCodeAt(n)), (d += 2));
          Na[d >> 1] = 0;
          return d - k;
        },
        yc = (a) => 2 * a.length,
        zc = (a, d) => {
          for (var h = 0, k = ""; !(h >= d / 4);) {
            var n = Pa[(a + 4 * h) >> 2];
            if (0 == n) break;
            ++h;
            65536 <= n
              ? ((n -= 65536),
                (k += String.fromCharCode(
                  55296 | (n >> 10),
                  56320 | (n & 1023),
                )))
              : (k += String.fromCharCode(n));
          }
          return k;
        },
        Ac = (a, d, h) => {
          h ??= 2147483647;
          if (4 > h) return 0;
          var k = d;
          h = k + h - 4;
          for (var n = 0; n < a.length; ++n) {
            var t = a.charCodeAt(n);
            if (55296 <= t && 57343 >= t) {
              var x = a.charCodeAt(++n);
              t = (65536 + ((t & 1023) << 10)) | (x & 1023);
            }
            Pa[d >> 2] = t;
            d += 4;
            if (d + 4 > h) break;
          }
          Pa[d >> 2] = 0;
          return d - k;
        },
        Bc = (a) => {
          for (var d = 0, h = 0; h < a.length; ++h) {
            var k = a.charCodeAt(h);
            55296 <= k && 57343 >= k && ++h;
            d += 4;
          }
          return d;
        },
        Cc = (a, d, h) => {
          var k = [];
          a = a.toWireType(k, h);
          k.length && (L[d >> 2] = Ub(k));
          return a;
        },
        Dc = [],
        Ec = {},
        Fc = (a) => {
          var d = Ec[a];
          return void 0 === d ? T(a) : d;
        },
        Gc = () => {
          function a(d) {
            d.$$$embind_global$$$ = d;
            var h =
              "object" == typeof $$$embind_global$$$ &&
              d.$$$embind_global$$$ == d;
            h || delete d.$$$embind_global$$$;
            return h;
          }
          if ("object" == typeof globalThis) return globalThis;
          if ("object" == typeof $$$embind_global$$$)
            return $$$embind_global$$$;
          "object" == typeof global && a(global)
            ? ($$$embind_global$$$ = global)
            : "object" == typeof self &&
              a(self) &&
              ($$$embind_global$$$ = self);
          if ("object" == typeof $$$embind_global$$$)
            return $$$embind_global$$$;
          throw Error("unable to get global object.");
        },
        Hc = (a) => {
          var d = Dc.length;
          Dc.push(a);
          return d;
        },
        Ic = (a, d) => {
          for (var h = Array(a), k = 0; k < a; ++k)
            h[k] = tc(L[(d + 4 * k) >> 2], `parameter ${k}`);
          return h;
        },
        Jc = Reflect.construct,
        Kc = {},
        Mc = () => {
          if (!Lc) {
            var a = {
                USER: "web_user",
                LOGNAME: "web_user",
                PATH: "/",
                PWD: "/",
                HOME: "/home/web_user",
                LANG:
                  (
                    ("object" == typeof navigator &&
                      navigator.languages &&
                      navigator.languages[0]) ||
                    "C"
                  ).replace("-", "_") + ".UTF-8",
                _: oa || "./this.program",
              },
              d;
            for (d in Kc) void 0 === Kc[d] ? delete a[d] : (a[d] = Kc[d]);
            var h = [];
            for (d in a) h.push(`${d}=${a[d]}`);
            Lc = h;
          }
          return Lc;
        },
        Lc,
        Nc = [null, [], []],
        Oc = Array(256),
        Pc = 0;
      256 > Pc;
      ++Pc
    )
      Oc[Pc] = String.fromCharCode(Pc);
    wb = Oc;
    (() => {
      let a = Eb.prototype;
      Object.assign(a, {
        isAliasOf: function (h) {
          if (!(this instanceof Eb && h instanceof Eb)) return !1;
          var k = this.ya.Ga.Ca,
            n = this.ya.Ea;
          h.ya = h.ya;
          var t = h.ya.Ga.Ca;
          for (h = h.ya.Ea; k.Na;) ((n = k.wb(n)), (k = k.Na));
          for (; t.Na;) ((h = t.wb(h)), (t = t.Na));
          return k === t && n === h;
        },
        clone: function () {
          this.ya.Ea || zb(this);
          if (this.ya.vb) return ((this.ya.count.value += 1), this);
          var h = Cb,
            k = Object,
            n = k.create,
            t = Object.getPrototypeOf(this),
            x = this.ya;
          h = h(
            n.call(k, t, {
              ya: {
                value: {
                  count: x.count,
                  ub: x.ub,
                  vb: x.vb,
                  Ea: x.Ea,
                  Ga: x.Ga,
                  La: x.La,
                  Ra: x.Ra,
                },
              },
            }),
          );
          h.ya.count.value += 1;
          h.ya.ub = !1;
          return h;
        },
        ["delete"]() {
          this.ya.Ea || zb(this);
          if (this.ya.ub && !this.ya.vb)
            throw new U("Object already scheduled for deletion");
          Bb(this);
          var h = this.ya;
          --h.count.value;
          0 === h.count.value && (h.La ? h.Ra.Va(h.La) : h.Ga.Ca.Va(h.Ea));
          this.ya.vb || ((this.ya.La = void 0), (this.ya.Ea = void 0));
        },
        isDeleted: function () {
          return !this.ya.Ea;
        },
        deleteLater: function () {
          this.ya.Ea || zb(this);
          if (this.ya.ub && !this.ya.vb)
            throw new U("Object already scheduled for deletion");
          Db.push(this);
          this.ya.ub = !0;
          return this;
        },
      });
      const d = Symbol.dispose;
      d && (a[d] = a["delete"]);
    })();
    Object.assign($b.prototype, {
      ec(a) {
        this.Ob && (a = this.Ob(a));
        return a;
      },
      Lb(a) {
        this.Va?.(a);
      },
      Pa: 8,
      readValueFromPointer: ib,
      fromWireType: function (a) {
        function d() {
          return this.Cb
            ? Zb(this.Ca.pb, { Ga: this.nc, Ea: h, Ra: this, La: a })
            : Zb(this.Ca.pb, { Ga: this, Ea: a });
        }
        var h = this.ec(a);
        if (!h) return (this.Lb(a), null);
        var k = Yb(this.Ca, h);
        if (void 0 !== k) {
          if (0 === k.ya.count.value)
            return ((k.ya.Ea = h), (k.ya.La = a), k.clone());
          k = k.clone();
          this.Lb(a);
          return k;
        }
        k = this.Ca.dc(h);
        k = Gb[k];
        if (!k) return d.call(this);
        k = this.Bb ? k.Yb : k.pointerType;
        var n = Wb(h, this.Ca, k.Ca);
        return null === n
          ? d.call(this)
          : this.Cb
            ? Zb(k.Ca.pb, { Ga: k, Ea: n, Ra: this, La: a })
            : Zb(k.Ca.pb, { Ga: k, Ea: n });
      },
    });
    mc.push(0, 1, void 0, 1, null, 1, !0, 1, !1, 1);
    K.count_emval_handles = () => mc.length / 2 - 5 - lc.length;
    var gd = {
        I: function () {
          return 0;
        },
        _: () => {},
        aa: function () {
          return 0;
        },
        Z: () => {},
        ba: function () {},
        ca: () => Za(""),
        E: (a) => {
          var d = gb[a];
          delete gb[a];
          var h = d.Ib,
            k = d.Va,
            n = d.Mb,
            t = n.map((x) => x.ic).concat(n.map((x) => x.uc));
          ub([a], t, (x) => {
            var v = {};
            n.forEach((y, u) => {
              var D = x[u],
                E = y.fc,
                I = y.hc,
                Q = x[u + n.length],
                R = y.tc,
                S = y.vc;
              v[y.ac] = {
                read: (J) => D.fromWireType(E(I, J)),
                write: (J, ka) => {
                  var Z = [];
                  R(S, J, Q.toWireType(Z, ka));
                  hb(Z);
                },
                optional: x[u].optional,
              };
            });
            return [
              {
                name: d.name,
                fromWireType: (y) => {
                  var u = {},
                    D;
                  for (D in v) u[D] = v[D].read(y);
                  k(y);
                  return u;
                },
                toWireType: (y, u) => {
                  for (var D in v)
                    if (!(D in u || v[D].optional))
                      throw new TypeError(`Missing field: "${D}"`);
                  var E = h();
                  for (D in v) v[D].write(E, u[D]);
                  null !== y && y.push(k, E);
                  return E;
                },
                Pa: 8,
                readValueFromPointer: ib,
                Qa: k,
              },
            ];
          });
        },
        O: (a, d, h) => {
          d = T(d);
          tb(a, {
            name: d,
            fromWireType: (k) => k,
            toWireType: function (k, n) {
              if ("bigint" != typeof n && "number" != typeof n)
                throw new TypeError(
                  `Cannot convert "${vb(n)}" to ${this.name}`,
                );
              "number" == typeof n && (n = BigInt(n));
              return n;
            },
            Pa: 8,
            readValueFromPointer: yb(d, h, -1 == d.indexOf("u")),
            Qa: null,
          });
        },
        la: (a, d, h, k) => {
          d = T(d);
          tb(a, {
            name: d,
            fromWireType: function (n) {
              return !!n;
            },
            toWireType: function (n, t) {
              return t ? h : k;
            },
            Pa: 8,
            readValueFromPointer: function (n) {
              return this.fromWireType(Ma[n]);
            },
            Qa: null,
          });
        },
        h: (a, d, h, k, n, t, x, v, y, u, D, E, I) => {
          D = T(D);
          t = bc(n, t);
          v &&= bc(x, v);
          u &&= bc(y, u);
          I = bc(E, I);
          var Q = Pb(D);
          Ib(Q, function () {
            gc(`Cannot construct ${D} due to unbound types`, [k]);
          });
          ub([a, d, h], k ? [k] : [], (R) => {
            R = R[0];
            if (k) {
              var S = R.Ca;
              var J = S.pb;
            } else J = Eb.prototype;
            R = Fb(D, function (...Ha) {
              if (Object.getPrototypeOf(this) !== ka)
                throw new U(`Use 'new' to construct ${D}`);
              if (void 0 === Z.bb)
                throw new U(`${D} has no accessible constructor`);
              var ja = Z.bb[Ha.length];
              if (void 0 === ja)
                throw new U(
                  `Tried to invoke ctor of ${D} with invalid number of parameters (${Ha.length}) - expected (${Object.keys(Z.bb).toString()}) parameters instead!`,
                );
              return ja.apply(this, Ha);
            });
            var ka = Object.create(J, { constructor: { value: R } });
            R.prototype = ka;
            var Z = new Qb(D, R, ka, I, S, t, v, u);
            if (Z.Na) {
              var wa;
              (wa = Z.Na).xb ?? (wa.xb = []);
              Z.Na.xb.push(Z);
            }
            S = new $b(D, Z, !0, !1, !1);
            wa = new $b(D + "*", Z, !1, !1, !1);
            J = new $b(D + " const*", Z, !1, !0, !1);
            Gb[a] = { pointerType: wa, Yb: J };
            ac(Q, R);
            return [S, wa, J];
          });
        },
        c: (a, d, h, k, n, t, x) => {
          var v = jc(h, k);
          d = T(d);
          d = kc(d);
          t = bc(n, t);
          ub([], [a], (y) => {
            function u() {
              gc(`Cannot call ${D} due to unbound types`, v);
            }
            y = y[0];
            var D = `${y.name}.${d}`;
            d.startsWith("@@") && (d = Symbol[d.substring(2)]);
            var E = y.Ca.constructor;
            void 0 === E[d]
              ? ((u.ab = h - 1), (E[d] = u))
              : (Hb(E, d, D), (E[d].Ha[h - 1] = u));
            ub([], v, (I) => {
              I = [I[0], null].concat(I.slice(1));
              I = ic(D, I, null, t, x);
              void 0 === E[d].Ha
                ? ((I.ab = h - 1), (E[d] = I))
                : (E[d].Ha[h - 1] = I);
              if (y.Ca.xb)
                for (const Q of y.Ca.xb)
                  Q.constructor.hasOwnProperty(d) || (Q.constructor[d] = I);
              return [];
            });
            return [];
          });
        },
        s: (a, d, h, k, n, t) => {
          var x = jc(d, h);
          n = bc(k, n);
          ub([], [a], (v) => {
            v = v[0];
            var y = `constructor ${v.name}`;
            void 0 === v.Ca.bb && (v.Ca.bb = []);
            if (void 0 !== v.Ca.bb[d - 1])
              throw new U(
                `Cannot register multiple constructors with identical number of parameters (${d - 1}) for class '${v.name}'! Overload resolution is currently only performed using the parameter count, not actual type info!`,
              );
            v.Ca.bb[d - 1] = () => {
              gc(`Cannot construct ${v.name} due to unbound types`, x);
            };
            ub([], x, (u) => {
              u.splice(1, 0, null);
              v.Ca.bb[d - 1] = ic(y, u, null, n, t);
              return [];
            });
            return [];
          });
        },
        a: (a, d, h, k, n, t, x, v) => {
          var y = jc(h, k);
          d = T(d);
          d = kc(d);
          t = bc(n, t);
          ub([], [a], (u) => {
            function D() {
              gc(`Cannot call ${E} due to unbound types`, y);
            }
            u = u[0];
            var E = `${u.name}.${d}`;
            d.startsWith("@@") && (d = Symbol[d.substring(2)]);
            v && u.Ca.oc.push(d);
            var I = u.Ca.pb,
              Q = I[d];
            void 0 === Q ||
            (void 0 === Q.Ha && Q.className !== u.name && Q.ab === h - 2)
              ? ((D.ab = h - 2), (D.className = u.name), (I[d] = D))
              : (Hb(I, d, E), (I[d].Ha[h - 2] = D));
            ub([], y, (R) => {
              R = ic(E, R, u, t, x);
              void 0 === I[d].Ha
                ? ((R.ab = h - 2), (I[d] = R))
                : (I[d].Ha[h - 2] = R);
              return [];
            });
            return [];
          });
        },
        u: (a, d, h) => {
          a = T(a);
          ub([], [d], (k) => {
            k = k[0];
            K[a] = k.fromWireType(h);
            return [];
          });
        },
        ja: (a) => tb(a, rc),
        n: (a, d, h, k) => {
          function n() {}
          d = T(d);
          n.values = {};
          tb(a, {
            name: d,
            constructor: n,
            fromWireType: function (t) {
              return this.constructor.values[t];
            },
            toWireType: (t, x) => x.value,
            Pa: 8,
            readValueFromPointer: sc(d, h, k),
            Qa: null,
          });
          Ib(d, n);
        },
        b: (a, d, h) => {
          var k = tc(a, "enum");
          d = T(d);
          a = k.constructor;
          k = Object.create(k.constructor.prototype, {
            value: { value: h },
            constructor: { value: Fb(`${k.name}_${d}`, function () {}) },
          });
          a.values[h] = k;
          a[d] = k;
        },
        N: (a, d, h) => {
          d = T(d);
          tb(a, {
            name: d,
            fromWireType: (k) => k,
            toWireType: (k, n) => n,
            Pa: 8,
            readValueFromPointer: uc(d, h),
            Qa: null,
          });
        },
        x: (a, d, h, k, n, t) => {
          var x = jc(d, h);
          a = T(a);
          a = kc(a);
          n = bc(k, n);
          Ib(
            a,
            function () {
              gc(`Cannot call ${a} due to unbound types`, x);
            },
            d - 1,
          );
          ub([], x, (v) => {
            v = [v[0], null].concat(v.slice(1));
            ac(a, ic(a, v, null, n, t), d - 1);
            return [];
          });
        },
        y: (a, d, h, k, n) => {
          d = T(d);
          -1 === n && (n = 4294967295);
          n = (v) => v;
          if (0 === k) {
            var t = 32 - 8 * h;
            n = (v) => (v << t) >>> t;
          }
          var x = d.includes("unsigned")
            ? function (v, y) {
                return y >>> 0;
              }
            : function (v, y) {
                return y;
              };
          tb(a, {
            name: d,
            fromWireType: n,
            toWireType: x,
            Pa: 8,
            readValueFromPointer: yb(d, h, 0 !== k),
            Qa: null,
          });
        },
        p: (a, d, h) => {
          function k(t) {
            return new n(Ka.buffer, L[(t + 4) >> 2], L[t >> 2]);
          }
          var n = [
            Int8Array,
            Uint8Array,
            Int16Array,
            Uint16Array,
            Int32Array,
            Uint32Array,
            Float32Array,
            Float64Array,
            BigInt64Array,
            BigUint64Array,
          ][d];
          h = T(h);
          tb(
            a,
            { name: h, fromWireType: k, Pa: 8, readValueFromPointer: k },
            { jc: !0 },
          );
        },
        q: (a, d, h, k, n, t, x, v, y, u, D, E) => {
          h = T(h);
          t = bc(n, t);
          v = bc(x, v);
          u = bc(y, u);
          E = bc(D, E);
          ub([a], [d], (I) => {
            I = I[0];
            return [new $b(h, I.Ca, !1, !1, !0, I, k, t, v, u, E)];
          });
        },
        ka: (a, d) => {
          d = T(d);
          tb(a, {
            name: d,
            fromWireType: function (h) {
              for (var k = L[h >> 2], n = h + 4, t, x = n, v = 0; v <= k; ++v) {
                var y = n + v;
                if (v == k || 0 == Ma[y])
                  ((x = x ? fb(Ma, x, y - x) : ""),
                    void 0 === t
                      ? (t = x)
                      : ((t += String.fromCharCode(0)), (t += x)),
                    (x = y + 1));
              }
              ec(h);
              return t;
            },
            toWireType: function (h, k) {
              k instanceof ArrayBuffer && (k = new Uint8Array(k));
              var n = "string" == typeof k;
              if (!(n || (ArrayBuffer.isView(k) && 1 == k.BYTES_PER_ELEMENT)))
                throw new U("Cannot pass non-string to std::string");
              var t = n ? ma(k) : k.length;
              var x = Qc(4 + t + 1),
                v = x + 4;
              L[x >> 2] = t;
              n ? na(k, v, t + 1) : Ma.set(k, v);
              null !== h && h.push(ec, x);
              return x;
            },
            Pa: 8,
            readValueFromPointer: ib,
            Qa(h) {
              ec(h);
            },
          });
        },
        G: (a, d, h) => {
          h = T(h);
          if (2 === d) {
            var k = wc;
            var n = xc;
            var t = yc;
            var x = (v) => Oa[v >> 1];
          } else
            4 === d && ((k = zc), (n = Ac), (t = Bc), (x = (v) => L[v >> 2]));
          tb(a, {
            name: h,
            fromWireType: (v) => {
              for (var y = L[v >> 2], u, D = v + 4, E = 0; E <= y; ++E) {
                var I = v + 4 + E * d;
                if (E == y || 0 == x(I))
                  ((D = k(D, I - D)),
                    void 0 === u
                      ? (u = D)
                      : ((u += String.fromCharCode(0)), (u += D)),
                    (D = I + d));
              }
              ec(v);
              return u;
            },
            toWireType: (v, y) => {
              if ("string" != typeof y)
                throw new U(`Cannot pass non-string to C++ string type ${h}`);
              var u = t(y),
                D = Qc(4 + u + d);
              L[D >> 2] = u / d;
              n(y, D + 4, u + d);
              null !== v && v.push(ec, D);
              return D;
            },
            Pa: 8,
            readValueFromPointer: ib,
            Qa(v) {
              ec(v);
            },
          });
        },
        F: (a, d, h, k, n, t) => {
          gb[a] = { name: T(d), Ib: bc(h, k), Va: bc(n, t), Mb: [] };
        },
        r: (a, d, h, k, n, t, x, v, y, u) => {
          gb[a].Mb.push({
            ac: T(d),
            ic: h,
            fc: bc(k, n),
            hc: t,
            uc: x,
            tc: bc(v, y),
            vc: u,
          });
        },
        ma: (a, d) => {
          d = T(d);
          tb(a, {
            Cc: !0,
            name: d,
            Pa: 0,
            fromWireType: () => {},
            toWireType: () => {},
          });
        },
        Q: () => {
          throw Infinity;
        },
        D: (a, d, h) => {
          a = oc(a);
          d = tc(d, "emval::as");
          return Cc(d, h, a);
        },
        ha: (a, d, h, k) => {
          a = Dc[a];
          d = oc(d);
          return a(null, d, h, k);
        },
        B: (a, d, h, k, n) => {
          a = Dc[a];
          d = oc(d);
          h = Fc(h);
          return a(d, d[h], k, n);
        },
        e: nc,
        oa: (a) => {
          if (0 === a) return Ub(Gc());
          a = Fc(a);
          return Ub(Gc()[a]);
        },
        A: (a, d, h) => {
          var k = Ic(a, d),
            n = k.shift();
          a--;
          var t = Array(a);
          d = `methodCaller<(${k.map((x) => x.name).join(", ")}) => ${n.name}>`;
          return Hc(
            Fb(d, (x, v, y, u) => {
              for (var D = 0, E = 0; E < a; ++E)
                ((t[E] = k[E].readValueFromPointer(u + D)), (D += k[E].Pa));
              x = 1 === h ? Jc(v, t) : v.apply(x, t);
              return Cc(n, y, x);
            }),
          );
        },
        z: (a, d) => {
          a = oc(a);
          d = oc(d);
          return Ub(a[d]);
        },
        na: (a) => {
          9 < a && (mc[a + 1] += 1);
        },
        g: (a) => Ub(Fc(a)),
        P: () => Ub({}),
        v: (a) => {
          var d = oc(a);
          hb(d);
          nc(a);
        },
        t: (a, d, h) => {
          a = oc(a);
          d = oc(d);
          h = oc(h);
          a[d] = h;
        },
        j: (a, d) => {
          a = tc(a, "_emval_take_value");
          a = a.readValueFromPointer(d);
          return Ub(a);
        },
        T: function () {
          return -52;
        },
        U: function () {},
        V: (a, d, h, k) => {
          var n = new Date().getFullYear(),
            t = new Date(n, 0, 1).getTimezoneOffset();
          n = new Date(n, 6, 1).getTimezoneOffset();
          L[a >> 2] = 60 * Math.max(t, n);
          Pa[d >> 2] = Number(t != n);
          d = (x) => {
            var v = Math.abs(x);
            return `UTC${0 <= x ? "-" : "+"}${String(Math.floor(v / 60)).padStart(2, "0")}${String(v % 60).padStart(2, "0")}`;
          };
          a = d(t);
          d = d(n);
          n < t ? (na(a, h, 17), na(d, k, 17)) : (na(a, k, 17), na(d, h, 17));
        },
        R: (a) => {
          var d = Ma.length;
          a >>>= 0;
          if (2147483648 < a) return !1;
          for (var h = 1; 4 >= h; h *= 2) {
            var k = d * (1 + 0.2 / h);
            k = Math.min(k, a + 100663296);
            a: {
              k =
                ((Math.min(
                  2147483648,
                  65536 * Math.ceil(Math.max(a, k) / 65536),
                ) -
                  Fa.buffer.byteLength +
                  65535) /
                  65536) |
                0;
              try {
                Fa.grow(k);
                Wa();
                var n = 1;
                break a;
              } catch (t) {}
              n = void 0;
            }
            if (n) return !0;
          }
          return !1;
        },
        X: (a, d) => {
          var h = 0,
            k = 0,
            n;
          for (n of Mc()) {
            var t = d + h;
            L[(a + k) >> 2] = t;
            h += na(n, t, Infinity) + 1;
            k += 4;
          }
          return 0;
        },
        Y: (a, d) => {
          var h = Mc();
          L[a >> 2] = h.length;
          a = 0;
          for (var k of h) a += ma(k) + 1;
          L[d >> 2] = a;
          return 0;
        },
        da: (a) => {
          pa(a, new db(a));
        },
        J: () => 52,
        S: function () {
          return 52;
        },
        $: () => 52,
        W: function () {
          return 70;
        },
        H: (a, d, h, k) => {
          for (var n = 0, t = 0; t < h; t++) {
            var x = L[d >> 2],
              v = L[(d + 4) >> 2];
            d += 8;
            for (var y = 0; y < v; y++) {
              var u = a,
                D = Ma[x + y],
                E = Nc[u];
              0 === D || 10 === D
                ? ((1 === u ? Da : Ea)(fb(E)), (E.length = 0))
                : E.push(D);
            }
            n += v;
          }
          L[k >> 2] = n;
          return 0;
        },
        ea: Rc,
        d: Sc,
        m: Tc,
        f: Uc,
        w: Vc,
        M: Wc,
        L: Xc,
        K: Yc,
        C: Zc,
        i: $c,
        l: ad,
        o: bd,
        k: cd,
        ia: dd,
        fa: ed,
        ga: fd,
      },
      hd = await (async function () {
        Xa++;
        var a = { a: gd };
        $a ??= K.locateFile
          ? K.locateFile("canvaskit.wasm", ra)
          : ra + "canvaskit.wasm";
        try {
          return (
            (hd = (await cb(a)).instance.exports),
            (Fa = hd.pa),
            Wa(),
            (Y = hd.sa),
            Xa--,
            0 == Xa && Ya && ((a = Ya), (Ya = null), a()),
            hd
          );
        } catch (d) {
          return (ba(d), Promise.reject(d));
        }
      })(),
      dc = hd.ra,
      Qc = (K._malloc = hd.ta),
      ec = (K._free = hd.ua),
      jd = hd.va,
      kd = hd.wa,
      ld = hd.xa;
    function Uc(a, d, h, k) {
      var n = ld();
      try {
        return Y.get(a)(d, h, k);
      } catch (t) {
        kd(n);
        if (t !== t + 0) throw t;
        jd(1, 0);
      }
    }
    function dd(a, d, h, k, n, t) {
      var x = ld();
      try {
        Y.get(a)(d, h, k, n, t);
      } catch (v) {
        kd(x);
        if (v !== v + 0) throw v;
        jd(1, 0);
      }
    }
    function cd(a, d, h, k, n) {
      var t = ld();
      try {
        Y.get(a)(d, h, k, n);
      } catch (x) {
        kd(t);
        if (x !== x + 0) throw x;
        jd(1, 0);
      }
    }
    function ad(a, d, h) {
      var k = ld();
      try {
        Y.get(a)(d, h);
      } catch (n) {
        kd(k);
        if (n !== n + 0) throw n;
        jd(1, 0);
      }
    }
    function Vc(a, d, h, k, n) {
      var t = ld();
      try {
        return Y.get(a)(d, h, k, n);
      } catch (x) {
        kd(t);
        if (x !== x + 0) throw x;
        jd(1, 0);
      }
    }
    function Sc(a, d) {
      var h = ld();
      try {
        return Y.get(a)(d);
      } catch (k) {
        kd(h);
        if (k !== k + 0) throw k;
        jd(1, 0);
      }
    }
    function bd(a, d, h, k) {
      var n = ld();
      try {
        Y.get(a)(d, h, k);
      } catch (t) {
        kd(n);
        if (t !== t + 0) throw t;
        jd(1, 0);
      }
    }
    function $c(a, d) {
      var h = ld();
      try {
        Y.get(a)(d);
      } catch (k) {
        kd(h);
        if (k !== k + 0) throw k;
        jd(1, 0);
      }
    }
    function fd(a, d, h, k, n, t, x, v, y, u) {
      var D = ld();
      try {
        Y.get(a)(d, h, k, n, t, x, v, y, u);
      } catch (E) {
        kd(D);
        if (E !== E + 0) throw E;
        jd(1, 0);
      }
    }
    function Zc(a) {
      var d = ld();
      try {
        Y.get(a)();
      } catch (h) {
        kd(d);
        if (h !== h + 0) throw h;
        jd(1, 0);
      }
    }
    function Tc(a, d, h) {
      var k = ld();
      try {
        return Y.get(a)(d, h);
      } catch (n) {
        kd(k);
        if (n !== n + 0) throw n;
        jd(1, 0);
      }
    }
    function ed(a, d, h, k, n, t, x) {
      var v = ld();
      try {
        Y.get(a)(d, h, k, n, t, x);
      } catch (y) {
        kd(v);
        if (y !== y + 0) throw y;
        jd(1, 0);
      }
    }
    function Rc(a) {
      var d = ld();
      try {
        return Y.get(a)();
      } catch (h) {
        kd(d);
        if (h !== h + 0) throw h;
        jd(1, 0);
      }
    }
    function Wc(a, d, h, k, n, t, x) {
      var v = ld();
      try {
        return Y.get(a)(d, h, k, n, t, x);
      } catch (y) {
        kd(v);
        if (y !== y + 0) throw y;
        jd(1, 0);
      }
    }
    function Xc(a, d, h, k, n, t, x, v) {
      var y = ld();
      try {
        return Y.get(a)(d, h, k, n, t, x, v);
      } catch (u) {
        kd(y);
        if (u !== u + 0) throw u;
        jd(1, 0);
      }
    }
    function Yc(a, d, h, k, n, t, x, v, y, u) {
      var D = ld();
      try {
        return Y.get(a)(d, h, k, n, t, x, v, y, u);
      } catch (E) {
        kd(D);
        if (E !== E + 0) throw E;
        jd(1, 0);
      }
    }
    function md() {
      0 < Xa
        ? (Ya = md)
        : 0 < Xa
          ? (Ya = md)
          : ((K.calledRun = !0),
            Ja || (hd.qa(), aa(K), K.onRuntimeInitialized?.()));
    }
    md();
    moduleRtn = ca;

    return moduleRtn;
  };
})();
if (typeof exports === "object" && typeof module === "object") {
  module.exports = CanvasKitInit;
  // This default export looks redundant, but it allows TS to import this
  // commonjs style module.
  module.exports.default = CanvasKitInit;
} else if (typeof define === "function" && define["amd"])
  define([], () => CanvasKitInit);
