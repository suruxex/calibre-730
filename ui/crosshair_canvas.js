// Modern Real Counter-Strike Scene Crosshair Renderer + Draggable Aim + 2.5x Loupe

(function () {
  const PRESET_COLORS = {
    0: [255, 50, 50],
    1: [50, 250, 50],
    2: [250, 250, 50],
    3: [60, 110, 255],
    4: [50, 250, 250],
  };

  const MAP_SCENES = {
    mirage: "/assets/scenes/map_mirage.webp",
    dust2: "/assets/scenes/map_dust2.webp",
    inferno_banana: "/assets/scenes/vm_game_bg.jpg",
    inferno_mid: "/assets/scenes/map_inferno.webp",
    nuke: "/assets/scenes/map_nuke.webp",
    cache: "/assets/scenes/map_cache.webp",
    ancient: "/assets/scenes/map_ancient.webp",
    anubis: "/assets/scenes/map_anubis.webp",
  };

  class CrosshairViewfinder {
    constructor(mainCanvas, loupeCanvas) {
      this.canvas = mainCanvas;
      this.ctx = mainCanvas.getContext("2d");
      this.loupe = loupeCanvas;
      this.lctx = loupeCanvas ? loupeCanvas.getContext("2d") : null;

      this.map = "mirage";
      this.showLoupe = true;
      this.firing = false;
      this.moving = false;
      this.recoilSpread = 0;
      this.moveSpread = 0;
      this.cvars = {};

      this.aimX = 0.5;
      this.aimY = 0.5;
      this._dragging = false;

      this._images = {};
      this._preloadScenes();
      this._bindInteraction();
      this._lastTs = 0;
      this._startLoop();
    }

    _preloadScenes() {
      for (const [key, src] of Object.entries(MAP_SCENES)) {
        const img = new Image();
        img.src = src;
        this._images[key] = img;
      }
    }

    _bindInteraction() {
      const updateAimFromEvent = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.aimX = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
        this.aimY = Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / rect.height));
      };

      this.canvas.addEventListener("mousedown", (e) => {
        if (e.button === 0) {
          this._dragging = true;
          this.firing = true;
          updateAimFromEvent(e);
        }
      });
      window.addEventListener("mousemove", (e) => {
        if (this._dragging) updateAimFromEvent(e);
      });
      window.addEventListener("mouseup", () => {
        this._dragging = false;
        this.firing = false;
      });
      this.canvas.addEventListener("dblclick", () => this.resetAim());
    }

    resetAim() {
      this.aimX = 0.5;
      this.aimY = 0.5;
    }

    setState(cvars) {
      this.cvars = cvars || {};
    }

    setMap(mapName) {
      this.map = mapName;
    }

    setSim(firing, moving) {
      this.firing = firing;
      this.moving = moving;
    }

    _startLoop() {
      const step = (ts) => {
        const dt = Math.min(0.05, (ts - (this._lastTs || ts)) / 1000);
        this._lastTs = ts;
        const targetRecoil = this.firing ? 14 : 0;
        const targetMove = this.moving ? 16 : 0;
        this.recoilSpread += (targetRecoil - this.recoilSpread) * Math.min(1, dt * 15);
        this.moveSpread += (targetMove - this.moveSpread) * Math.min(1, dt * 11);
        this.render();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    _drawCoverImage(ctx, img, w, h) {
      const iw = img.naturalWidth || w;
      const ih = img.naturalHeight || h;
      const scale = Math.max(w / iw, h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }

    _drawBackground(ctx, w, h) {
      if (this.map === "grid") {
        ctx.fillStyle = "#121418";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(255,255,255,0.045)";
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 24) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        for (let y = 0; y < h; y += 24) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        ctx.strokeStyle = "rgba(76,163,255,0.18)";
        [48, 110, 180].forEach((r) => {
          ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2); ctx.stroke();
        });
        return;
      }

      const img = this._images[this.map];
      if (img && img.complete && img.naturalWidth > 0) {
        this._drawCoverImage(ctx, img, w, h);
      } else {
        ctx.fillStyle = "#101216";
        ctx.fillRect(0, 0, w, h);
      }
    }

    _resolveColor() {
      const idx = parseInt(this.cvars.cl_crosshaircolor ?? "1", 10);
      let r, g, b;
      if (idx === 5) {
        r = parseInt(this.cvars.cl_crosshaircolor_r ?? "50", 10);
        g = parseInt(this.cvars.cl_crosshaircolor_g ?? "255", 10);
        b = parseInt(this.cvars.cl_crosshaircolor_b ?? "165", 10);
      } else {
        [r, g, b] = PRESET_COLORS[idx] || PRESET_COLORS[1];
      }
      const useAlpha = parseInt(this.cvars.cl_crosshairusealpha ?? "1", 10) !== 0;
      const alphaVal = useAlpha ? parseInt(this.cvars.cl_crosshairalpha ?? "255", 10) : 255;
      return {
        r: Math.max(0, Math.min(255, r || 0)),
        g: Math.max(0, Math.min(255, g || 0)),
        b: Math.max(0, Math.min(255, b || 0)),
        a: Math.max(0, Math.min(255, alphaVal)) / 255,
      };
    }

    render() {
      const rect = this.canvas.getBoundingClientRect();
      if (rect && rect.width > 120) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const tw = Math.round(rect.width * dpr);
        const th = Math.max(180, Math.round(tw * 9 / 16));
        if (this.canvas.width !== tw || this.canvas.height !== th) {
          this.canvas.width = tw;
          this.canvas.height = th;
        }
      }

      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      this._drawBackground(ctx, w, h);

      const style = parseInt(this.cvars.cl_crosshairstyle ?? "4", 10);
      let dynamicExtra = 0;
      if (style === 0 || style === 3) dynamicExtra = this.recoilSpread + this.moveSpread;
      else if (style === 2) dynamicExtra = (this.recoilSpread + this.moveSpread) * 0.7;
      else if (style === 5) dynamicExtra = this.recoilSpread * 0.9;

      const cx = Math.round(w * this.aimX);
      const cy = Math.round(h * this.aimY);

      CrosshairViewfinder.drawCrosshair(ctx, cx, cy, this.cvars, {
        previewWidth: w,
        previewHeight: h,
        dynamicExtra,
      });

      if (this.showLoupe && this.lctx && this.loupe) {
        const lw = this.loupe.width;
        const lh = this.loupe.height;
        const zoom = Math.max(2.5, (h / 360) * 3.0);
        const sw = Math.max(18, Math.round(lw / zoom));
        const sh = Math.max(18, Math.round(lh / zoom));
        const sx = Math.max(0, Math.min(w - sw, Math.round(cx - sw / 2)));
        const sy = Math.max(0, Math.min(h - sh, Math.round(cy - sh / 2)));
        this.lctx.imageSmoothingEnabled = false;
        this.lctx.clearRect(0, 0, lw, lh);
        this.lctx.drawImage(this.canvas, sx, sy, sw, sh, 0, 0, lw, lh);
      }
    }

    static drawCrosshair(ctx, cx, cy, cvars, opts = {}) {
      const dummy = { cvars: cvars || {} };
      const col = CrosshairViewfinder.prototype._resolveColor.call(dummy);
      const refH = opts.previewHeight || 540;
      const visualScale = Math.max(0.75, refH / 540);
      const stretchX = opts.stretchX || 1.0;
      const dynamicExtra = opts.dynamicExtra || 0;

      const style = parseInt((cvars || {}).cl_crosshairstyle ?? "4", 10);
      const rawSize = Math.max(0, parseFloat((cvars || {}).cl_crosshairsize ?? "2.0"));
      const rawThick = Math.max(0.1, parseFloat((cvars || {}).cl_crosshairthickness ?? "0.5"));
      const rawGap = style === 1
        ? parseFloat((cvars || {}).cl_fixedcrosshairgap ?? "3.0")
        : parseFloat((cvars || {}).cl_crosshairgap ?? "-3.0");
      const drawOutline = parseInt((cvars || {}).cl_crosshair_drawoutline ?? "0", 10) === 1;
      const rawOutline = Math.max(0.5, parseFloat((cvars || {}).cl_crosshair_outlinethickness ?? "1.0"));
      const hasDot = parseInt((cvars || {}).cl_crosshairdot ?? "0", 10) === 1;
      const isT = parseInt((cvars || {}).cl_crosshair_t ?? "0", 10) === 1;

      // Pixel-snapped geometry with >=2px colored core at 1:1 monitor DPI so thin lines stay luminous & razor-sharp
      const lenY = rawSize > 0 ? Math.max(2, Math.round(rawSize * 3.5 * visualScale)) : 0;
      const lenX = rawSize > 0 ? Math.max(2, Math.round(lenY * stretchX)) : 0;
      const thickY = Math.max(2, Math.round(rawThick * 2.1 * visualScale));
      const thickX = Math.max(2, Math.round(thickY * stretchX));
      const outlineY = Math.max(1, Math.round(rawOutline * 0.9 * visualScale));
      const outlineX = Math.max(1, Math.round(outlineY * stretchX));

      const baseGapY = Math.round((5 + rawGap * 1.35 + dynamicExtra * 0.9) * visualScale);
      const gapY = Math.max(0, baseGapY);
      const gapX = Math.max(0, Math.round(gapY * stretchX));

      const icx = Math.round(cx);
      const icy = Math.round(cy);

      const rects = [];
      if (lenY > 0) {
        rects.push([icx - gapX - lenX, icy - Math.floor(thickY / 2), lenX, thickY]);
        rects.push([icx + gapX, icy - Math.floor(thickY / 2), lenX, thickY]);
        if (!isT) rects.push([icx - Math.floor(thickX / 2), icy - gapY - lenY, thickX, lenY]);
        rects.push([icx - Math.floor(thickX / 2), icy + gapY, thickX, lenY]);
      }
      if (hasDot) {
        const dx = Math.max(2, thickX);
        const dy = Math.max(2, thickY);
        rects.push([icx - Math.floor(dx / 2), icy - Math.floor(dy / 2), dx, dy]);
      }

      if (drawOutline && rawOutline > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, col.a * 0.96)})`;
        for (const [rx, ry, rw, rh] of rects) {
          ctx.fillRect(
            Math.round(rx - outlineX),
            Math.round(ry - outlineY),
            Math.round(rw + outlineX * 2),
            Math.round(rh + outlineY * 2)
          );
        }
      }

      ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${col.a})`;
      for (const [rx, ry, rw, rh] of rects) {
        ctx.fillRect(Math.round(rx), Math.round(ry), Math.round(rw), Math.round(rh));
      }

      if (style === 2) {
        const splitDist = parseInt((cvars || {}).cl_crosshair_dynamic_splitdist ?? "7", 10) + dynamicExtra;
        const outerRatio = parseFloat((cvars || {}).cl_crosshair_dynamic_maxdist_splitratio ?? "0.3");
        const outerMod = parseFloat((cvars || {}).cl_crosshair_dynamic_splitalpha_outermod ?? "0.5");
        const outerLenY = Math.max(2, Math.round(lenY * outerRatio));
        const outerLenX = Math.max(2, Math.round(outerLenY * stretchX));
        const outerOffY = Math.round(gapY + lenY + splitDist * 1.0 * visualScale);
        const outerOffX = Math.round(outerOffY * stretchX);
        ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${col.a * outerMod})`;
        ctx.fillRect(icx - outerOffX - outerLenX, icy - Math.floor(thickY / 2), outerLenX, thickY);
        ctx.fillRect(icx + outerOffX, icy - Math.floor(thickY / 2), outerLenX, thickY);
        if (!isT) ctx.fillRect(icx - Math.floor(thickX / 2), icy - outerOffY - outerLenY, thickX, outerLenY);
        ctx.fillRect(icx - Math.floor(thickX / 2), icy + outerOffY, thickX, outerLenY);
      }
    }
  }

  window.CrosshairViewfinder = CrosshairViewfinder;
  window.CalibreCrosshair = CrosshairViewfinder;
})();
