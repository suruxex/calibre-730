// Modern Real Counter-Strike Scene Crosshair Renderer + Draggable Aim + 2.5x Loupe

(function () {
  const PRESET_COLORS = {
    0: [255, 50, 50],
    1: [50, 250, 50],
    2: [250, 250, 50],
    3: [60, 110, 255],
    4: [50, 250, 250],
  };

  // Exact Valve Panorama Settings CrosshairPreview maps & CSS offsets (1920x1080 source)
  // From csgo/panorama/styles/settings/settings.css (.bkg-dust2, .bkg-aztec, .bkg-mirage, .bkg-office)
  const PANORAMA_SCENES = {
    dust2: {
      src: "/assets/scenes/csgo_pano_dust2.webp",
      left: 435,
      top: 470,
      anchorX: 845,
      anchorY: 534,
      label: "Dust 2 · Site B",
    },
    aztec: {
      src: "/assets/scenes/csgo_pano_aztec.webp",
      left: 642,
      top: 421,
      anchorX: 1052,
      anchorY: 485,
      label: "Aztec",
    },
    mirage: {
      src: "/assets/scenes/csgo_pano_mirage.webp",
      left: 855,
      top: 690,
      anchorX: 1265,
      anchorY: 754,
      label: "Mirage · Site A",
    },
    office: {
      src: "/assets/scenes/csgo_pano_office.webp",
      left: 887,
      top: 585,
      anchorX: 1297,
      anchorY: 649,
      label: "Office",
    },
  };
  const PANORAMA_ORDER = ["dust2", "aztec", "mirage", "office"];

  const MAP_SCENES = {
    mirage: "/assets/scenes/csgo_pano_mirage.webp",
    dust2: "/assets/scenes/csgo_pano_dust2.webp",
    aztec: "/assets/scenes/csgo_pano_aztec.webp",
    office: "/assets/scenes/csgo_pano_office.webp",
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

      this.mode = "panorama";
      this.map = "dust2";
      this.panoIndex = 0;
      this.showLoupe = true;
      this.firing = false;
      this.moving = false;
      this.moveState = "stationary"; // stationary | walk | run | crouch
      this.recoilSpread = 0;
      this.moveSpread = 0;
      this.cvars = {};
      this.onUpdate = null;

      this.aimX = 0.5;
      this.aimY = 0.5;
      this._dragging = false;

      this._images = {};
      this._hudPips = {};
      this._preloadScenes();
      this._bindInteraction();
      this._lastTs = 0;
      this._lastMetrics = null;
      this._startLoop();
    }

    _preloadScenes() {
      for (const [key, src] of Object.entries(MAP_SCENES)) {
        const img = new Image();
        img.src = src;
        this._images[key] = img;
      }
      for (const key of ["crosshairpip2", "reticlepip"]) {
        const img = new Image();
        img.src = `/assets/hud/${key}.png`;
        this._hudPips[key] = img;
      }
    }

    _bindInteraction() {
      const updateAimFromEvent = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const padY = this.mode === "panorama" ? 0.14 : 0.08;
        this.aimX = Math.max(0.06, Math.min(0.94, (e.clientX - rect.left) / rect.width));
        this.aimY = Math.max(padY, Math.min(1 - padY, (e.clientY - rect.top) / rect.height));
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

    setMode(mode) {
      this.mode = mode === "full" ? "full" : "panorama";
      if (this.mode === "panorama" && !PANORAMA_SCENES[this.map]) {
        this.map = PANORAMA_ORDER[this.panoIndex] || "dust2";
      }
      this.resetAim();
    }

    setMap(mapName) {
      this.map = mapName;
      const idx = PANORAMA_ORDER.indexOf(mapName);
      if (idx >= 0) this.panoIndex = idx;
    }

    cyclePanoramaMap(delta) {
      this.panoIndex = (PANORAMA_ORDER.length + this.panoIndex + delta) % PANORAMA_ORDER.length;
      this.map = PANORAMA_ORDER[this.panoIndex];
      return { key: this.map, ...PANORAMA_SCENES[this.map] };
    }

    getPanoramaInfo() {
      const key = PANORAMA_SCENES[this.map] ? this.map : PANORAMA_ORDER[this.panoIndex];
      return { key, ...PANORAMA_SCENES[key] };
    }

    setMoveState(nextState) {
      this.moveState = nextState || "stationary";
      this.moving = this.moveState === "walk" || this.moveState === "run";
    }

    cycleMoveState() {
      const order = ["stationary", "walk", "run", "crouch"];
      const next = order[(order.indexOf(this.moveState) + 1) % order.length];
      this.setMoveState(next);
      return next;
    }

    setSim(firing, moving) {
      this.firing = firing;
      this.moving = moving;
      if (!moving && (this.moveState === "walk" || this.moveState === "run")) {
        this.moveState = "stationary";
      }
    }

    _startLoop() {
      const step = (ts) => {
        const dt = Math.min(0.05, (ts - (this._lastTs || ts)) / 1000);
        this._lastTs = ts;
        const targetRecoil = this.firing ? 11.5 : 0;
        let targetMove = 0;
        if (this.moveState === "run" || (this.moving && this.moveState === "stationary")) targetMove = 14;
        else if (this.moveState === "walk") targetMove = 5.5;
        else if (this.moveState === "crouch") targetMove = -1.1;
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

    _drawPanoramaCrop(ctx, img, w, h, dpr) {
      const iw = img.naturalWidth || 1920;
      const ih = img.naturalHeight || 1080;
      const spec = PANORAMA_SCENES[this.map] || PANORAMA_SCENES.dust2;
      // 1:1 native 1080p CS:GO Panorama pixel window centered on Valve's settings.css offset
      const cssW = w / dpr;
      const cssH = h / dpr;
      const sx = Math.max(0, Math.min(iw - cssW, Math.round(spec.anchorX - cssW / 2)));
      const sy = Math.max(0, Math.min(ih - cssH, Math.round(spec.anchorY - cssH / 2)));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, sx, sy, Math.min(iw - sx, cssW), Math.min(ih - sy, cssH), 0, 0, w, h);
    }

    _drawBackground(ctx, w, h, dpr) {
      if (this.mode === "panorama") {
        const key = PANORAMA_SCENES[this.map] ? this.map : "dust2";
        const img = this._images[key];
        if (img && img.complete && img.naturalWidth > 0) {
          this._drawPanoramaCrop(ctx, img, w, h, dpr);
        } else {
          ctx.fillStyle = "#181a1f";
          ctx.fillRect(0, 0, w, h);
        }
        return;
      }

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
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (rect && rect.width > 120) {
        const tw = Math.round(rect.width * dpr);
        const th = this.mode === "panorama"
          ? Math.max(128, Math.round((rect.height || 164) * dpr))
          : Math.max(180, Math.round(tw * 9 / 16));
        if (this.canvas.width !== tw || this.canvas.height !== th) {
          this.canvas.width = tw;
          this.canvas.height = th;
        }
      }

      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;
      this._drawBackground(ctx, w, h, dpr);

      const style = parseInt(this.cvars.cl_crosshairstyle ?? "4", 10);
      let dynamicExtra = 0;
      if (style === 0 || style === 3) dynamicExtra = this.recoilSpread + this.moveSpread;
      else if (style === 2) dynamicExtra = (this.recoilSpread + this.moveSpread) * 0.7;
      else if (style === 5) dynamicExtra = this.recoilSpread * 0.85;

      const cx = Math.round(w * this.aimX);
      const cy = Math.round(h * this.aimY);

      const pxScale = this.mode === "panorama"
        ? dpr
        : Math.max(0.95 * dpr, (h / 1080) * 1.45);

      this._lastMetrics = CrosshairViewfinder.drawCrosshair(ctx, cx, cy, this.cvars, {
        previewWidth: w,
        previewHeight: h,
        pxScale,
        dynamicExtra,
      });

      if (this.showLoupe && this.lctx && this.loupe) {
        const lw = this.loupe.width;
        const lh = this.loupe.height;
        const zoom = this.mode === "panorama" ? 4.0 : Math.max(2.5, (h / 360) * 3.0);
        const sw = Math.max(18, Math.round((lw / zoom) * dpr));
        const sh = Math.max(18, Math.round((lh / zoom) * dpr));
        const sx = Math.max(0, Math.min(w - sw, Math.round(cx - sw / 2)));
        const sy = Math.max(0, Math.min(h - sh, Math.round(cy - sh / 2)));
        this.lctx.imageSmoothingEnabled = false;
        this.lctx.clearRect(0, 0, lw, lh);
        this.lctx.drawImage(this.canvas, sx, sy, sw, sh, 0, 0, lw, lh);
      }

      if (typeof this.onUpdate === "function" && this._lastMetrics) {
        this.onUpdate(this._lastMetrics);
      }
    }

    getMetrics() {
      return this._lastMetrics;
    }

    static drawCrosshair(ctx, cx, cy, cvars, opts = {}) {
      const dummy = { cvars: cvars || {} };
      const col = CrosshairViewfinder.prototype._resolveColor.call(dummy);
      const refH = opts.previewHeight || 540;
      const pxScale = opts.pxScale || Math.max(0.85, (refH / 1080) * 1.5);
      const stretchX = opts.stretchX || 1.0;
      const dynamicExtra = opts.dynamicExtra || 0;

      const useWeaponGap = parseInt((cvars || {}).cl_crosshairgap_useweaponvalue ?? "0", 10) === 1;
      const weaponGapExtra = useWeaponGap
        ? (opts.weapon === "karambit" ? 4.0 : opts.weapon === "deagle" ? 2.0 : 0)
        : 0;

      const style = parseInt((cvars || {}).cl_crosshairstyle ?? "4", 10);
      const rawSize = Math.max(0, parseFloat((cvars || {}).cl_crosshairsize ?? "2.0"));
      const rawThick = Math.max(0.1, parseFloat((cvars || {}).cl_crosshairthickness ?? "0.5"));
      const rawGap = style === 1
        ? parseFloat((cvars || {}).cl_fixedcrosshairgap ?? "3.0")
        : parseFloat((cvars || {}).cl_crosshairgap ?? "-3.0");
      const drawOutline = parseInt((cvars || {}).cl_crosshair_drawoutline ?? "0", 10) === 1;
      const rawOutline = Math.max(0.0, parseFloat((cvars || {}).cl_crosshair_outlinethickness ?? "1.0"));
      const hasDot = parseInt((cvars || {}).cl_crosshairdot ?? "0", 10) === 1;
      const isT = parseInt((cvars || {}).cl_crosshair_t ?? "0", 10) === 1;

      // Exact CS:GO Style 0 / 1 Panorama Default (crosshair.xml + crosshair.css)
      if (style === 0 || style === 1) {
        const sIdx = parseInt((cvars || {}).cl_crosshaircolor ?? "1", 10);
        const panoColors = {
          0: [201, 49, 33],
          1: [130, 177, 22],
          2: [255, 204, 0],
          3: [0, 255, 255],
          4: [150, 255, 255],
        };
        const [pr, pg, pb] = sIdx === 5 ? [col.r, col.g, col.b] : (panoColors[sIdx] || panoColors[1]);
        const icx = Math.round(cx);
        const icy = Math.round(cy);

        const dotSz = Math.max(1, Math.round(2 * pxScale));
        const arcLen = Math.max(4, Math.round(9 * pxScale));
        const arcLenX = Math.max(4, Math.round(arcLen * stretchX));
        const arcThk = Math.max(1, Math.round(1.5 * pxScale));
        const arcGap = Math.max(2, Math.round((4 + (style === 1 ? rawGap * 1.15 : 0) + weaponGapExtra + (style === 0 ? dynamicExtra * 0.65 : 0)) * pxScale));
        const arcGapX = Math.max(2, Math.round(arcGap * stretchX));

        const sRects = [
          [icx - Math.floor(dotSz / 2), icy - Math.floor(dotSz / 2), dotSz, dotSz],
          [icx - arcGapX - arcLenX, icy - Math.floor(arcThk / 2), arcLenX, arcThk],
          [icx + arcGapX, icy - Math.floor(arcThk / 2), arcLenX, arcThk],
          [icx - Math.floor(arcThk / 2), icy - arcGap - arcLen, arcThk, arcLen],
          [icx - Math.floor(arcThk / 2), icy + arcGap, arcThk, arcLen],
        ];
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, col.a * 0.72)})`;
        for (const [rx, ry, rw, rh] of sRects) {
          ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
        }
        ctx.fillStyle = `rgba(${pr}, ${pg}, ${pb}, ${col.a})`;
        for (const [rx, ry, rw, rh] of sRects) {
          ctx.fillRect(rx, ry, rw, rh);
        }

        const pipOff = Math.round(arcGap + arcLen + (style === 0 ? 5 + dynamicExtra * 1.05 : 4) * pxScale);
        const pipOffX = Math.round(pipOff * stretchX);
        const pipW = Math.max(2, Math.round(5 * pxScale));
        const pipH = Math.max(2, Math.round(2 * pxScale));
        const pipRects = [
          [icx - pipOffX - pipH, icy - Math.floor(pipW / 2), pipH, pipW],
          [icx + pipOffX, icy - Math.floor(pipW / 2), pipH, pipW],
          [icx - Math.floor(pipW / 2), icy - pipOff - pipH, pipW, pipH],
          [icx - Math.floor(pipW / 2), icy + pipOff, pipW, pipH],
        ];
        ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, col.a * 0.6)})`;
        for (const [rx, ry, rw, rh] of pipRects) {
          ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
        }
        ctx.fillStyle = `rgba(${pr}, ${pg}, ${pb}, ${Math.min(1, col.a * 0.92)})`;
        for (const [rx, ry, rw, rh] of pipRects) {
          ctx.fillRect(rx, ry, rw, rh);
        }
        return { pxScale, lenPx: arcLen, thickPx: arcThk, gapPx: arcGap, outlinePx: 1, style };
      }

      // Calibrated CS:GO Source 1080p Pixel Formula (verified 1:1 against CS:GO Legacy Panorama output):
      // At 1080p (pxScale=1): armLen = round(size * 2), thick = round(max(0.5, thickness) * 2),
      // halfGap = (5.0 + gap + spread) * 2, outline = round(outlinethickness).
      const lenY = rawSize > 0 ? Math.max(1, Math.round(rawSize * 2.0 * pxScale)) : 0;
      const lenX = rawSize > 0 ? Math.max(1, Math.round(lenY * stretchX)) : 0;
      const thickY = Math.max(1, Math.round(Math.max(0.5, rawThick) * 2.0 * pxScale));
      const thickX = Math.max(1, Math.round(thickY * stretchX));

      const rawHalfGap = (5.0 + rawGap + weaponGapExtra) * 2.0 * pxScale + dynamicExtra * pxScale * 1.1;
      const halfGapY = Math.max(0, rawHalfGap);
      const halfGapX = Math.max(0, rawHalfGap * stretchX);

      // Symmetrical integer centering matching Source CHudCrosshair odd vs even bar widths
      const icx = Math.round(cx);
      const icy = Math.round(cy);
      const barLeftX = thickX % 2 === 1 ? icx - Math.floor(thickX / 2) : icx - thickX / 2;
      const barTopY = thickY % 2 === 1 ? icy - Math.floor(thickY / 2) : icy - thickY / 2;
      const geomCx = barLeftX + thickX / 2;
      const geomCy = barTopY + thickY / 2;

      const xLeftEnd = Math.floor(geomCx - halfGapX + 0.05);
      const xRightStart = Math.ceil(geomCx + halfGapX - 0.05);
      const yTopEnd = Math.floor(geomCy - halfGapY + 0.05);
      const yBotStart = Math.ceil(geomCy + halfGapY - 0.05);

      const rects = [];
      if (lenX > 0 && lenY > 0) {
        rects.push([xLeftEnd - lenX, barTopY, lenX, thickY]);
        rects.push([xRightStart, barTopY, lenX, thickY]);
        if (!isT) rects.push([barLeftX, yTopEnd - lenY, thickX, lenY]);
        rects.push([barLeftX, yBotStart, thickX, lenY]);
      }
      if (hasDot) {
        rects.push([barLeftX, barTopY, thickX, thickY]);
      }

      let outPx = 0;
      if (drawOutline && rawOutline > 0) {
        outPx = Math.max(1, Math.round(rawOutline * pxScale));
        const outlineAlpha = rawOutline < 0.75 ? Math.min(1, col.a * 0.65) : Math.min(1, col.a * 0.92);
        ctx.fillStyle = `rgba(0, 0, 0, ${outlineAlpha})`;
        for (const [rx, ry, rw, rh] of rects) {
          ctx.fillRect(
            Math.round(rx - outPx),
            Math.round(ry - outPx),
            Math.round(rw + outPx * 2),
            Math.round(rh + outPx * 2)
          );
        }
      }

      ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${col.a})`;
      for (const [rx, ry, rw, rh] of rects) {
        ctx.fillRect(Math.round(rx), Math.round(ry), Math.round(rw), Math.round(rh));
      }

      if (style === 2) {
        const splitDist = parseInt((cvars || {}).cl_crosshair_dynamic_splitdist ?? "7", 10);
        const outerRatio = parseFloat((cvars || {}).cl_crosshair_dynamic_maxdist_splitratio ?? "0.3");
        const outerMod = parseFloat((cvars || {}).cl_crosshair_dynamic_splitalpha_outermod ?? "0.5");
        const outerLenY = lenY > 0 ? Math.max(1, Math.round(lenY * outerRatio)) : Math.max(1, thickY);
        const outerLenX = lenX > 0 ? Math.max(1, Math.round(lenX * outerRatio)) : Math.max(1, thickX);
        const outerDistY = Math.round(halfGapY + lenY + splitDist * 1.4 * pxScale + dynamicExtra * 0.9 * pxScale);
        const outerDistX = Math.round(outerDistY * stretchX);
        const xOL = Math.floor(geomCx - outerDistX);
        const xOR = Math.ceil(geomCx + outerDistX);
        const yOT = Math.floor(geomCy - outerDistY);
        const yOB = Math.ceil(geomCy + outerDistY);
        ctx.fillStyle = `rgba(${col.r}, ${col.g}, ${col.b}, ${col.a * outerMod})`;
        ctx.fillRect(xOL - outerLenX, barTopY, outerLenX, thickY);
        ctx.fillRect(xOR, barTopY, outerLenX, thickY);
        if (!isT) ctx.fillRect(barLeftX, yOT - outerLenY, thickX, outerLenY);
        ctx.fillRect(barLeftX, yOB, thickX, outerLenY);
      }

      return {
        pxScale,
        lenPx: Math.round(lenY / (opts.pxScale || 1)),
        thickPx: Math.round(thickY / (opts.pxScale || 1)),
        gapPx: Number((halfGapY / (opts.pxScale || 1)).toFixed(1)),
        outlinePx: Math.round(outPx / (opts.pxScale || 1)),
        style,
      };
    }
  }

  window.CrosshairViewfinder = CrosshairViewfinder;
  window.CalibreCrosshair = CrosshairViewfinder;
  window.PANORAMA_SCENES = PANORAMA_SCENES;
})();
