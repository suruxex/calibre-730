/* Live CS:GO First-Person Viewmodel, Crosshair, Resolution/Aspect & HUD Compositor */
(function (global) {
  "use strict";

  const VM_SCENES = {
    inferno: "/assets/scenes/vm_game_bg.jpg",
    mirage: "/assets/scenes/map_mirage.webp",
    dust2: "/assets/scenes/map_dust2.webp",
    nuke: "/assets/scenes/map_nuke.webp",
    cache: "/assets/scenes/map_cache.webp",
  };

  const WEAPON_SPRITES = {
    ak47: {
      url: "/assets/viewmodels/ak47_arms.png",
      icon: "ak47",
      name: "AK-47",
      mag: "30",
      reserve: "90",
      slot: 1,
    },
    deagle: {
      url: "/assets/viewmodels/deagle_arms.png",
      icon: "deagle",
      name: "DESERT EAGLE",
      mag: "7",
      reserve: "35",
      slot: 2,
    },
    karambit: {
      url: "/assets/viewmodels/karambit_arms.png",
      icon: "karambit",
      name: "★ KARAMBIT",
      mag: "∞",
      reserve: "",
      slot: 3,
    },
  };

  const ASPECT_MODES = {
    "16:9": { offW: 1920, offH: 1080, stretch: false, label: "1920×1080 · 16:9" },
    "16:10s": { offW: 1728, offH: 1080, stretch: true, label: "1680×1050 · 16:10" },
    "4:3s": { offW: 1440, offH: 1080, stretch: true, label: "1280×960 · 4:3" },
    "4:3b": { offW: 1440, offH: 1080, stretch: false, label: "1280×960 · 4:3 BB" },
  };

  const HUD_ICON_URLS = {
    health: "/assets/hud/health.png",
    armor: "/assets/hud/armor.png",
    bullets: "/assets/hud/bullets.png",
    c4: "/assets/hud/c4.png",
    ct_logo: "/assets/hud/ct_logo.png",
    t_logo: "/assets/hud/t_logo.png",
    ak47: "/assets/hud/ak47_icon.png",
    deagle: "/assets/hud/deagle_icon.png",
    karambit: "/assets/hud/karambit_icon.png",
    smoke: "/assets/hud/smoke_icon.png",
    flash: "/assets/hud/flash_icon.png",
    he: "/assets/hud/he_icon.png",
    molly: "/assets/hud/molly_icon.png",
  };

  const RADAR_URLS = {
    inferno: "/assets/scenes/csgo_radar_inferno.png",
    mirage: "/assets/scenes/csgo_radar_mirage.png",
    dust2: "/assets/scenes/csgo_radar_dust2.png",
    nuke: "/assets/scenes/csgo_radar_nuke.png",
    cache: "/assets/scenes/csgo_radar_overpass.png",
  };

  const HUD_PALETTE = [
    { fill: "#dce6f2", glow: "rgba(220,230,242,0.55)" },
    { fill: "#f2f5f8", glow: "rgba(255,255,255,0.45)" },
    { fill: "#7fd4ff", glow: "rgba(127,212,255,0.45)" },
    { fill: "#5a9cff", glow: "rgba(90,156,255,0.45)" },
    { fill: "#b88cff", glow: "rgba(184,140,255,0.45)" },
    { fill: "#ff5c6a", glow: "rgba(255,92,106,0.45)" },
    { fill: "#ff9a3c", glow: "rgba(255,154,60,0.45)" },
    { fill: "#ffe44d", glow: "rgba(255,228,77,0.45)" },
    { fill: "#67f07b", glow: "rgba(103,240,123,0.45)" },
    { fill: "#46e8d4", glow: "rgba(70,232,212,0.45)" },
    { fill: "#ff7bc2", glow: "rgba(255,123,194,0.45)" },
  ];

  class ViewmodelStage {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this._offCanvas = document.createElement("canvas");
      this._offCtx = this._offCanvas.getContext("2d");

      this.cvars = {};
      this.scene = options.scene || "inferno";
      this.aspect = options.aspect || "16:9";
      this.weapon = options.weapon || "ak47";
      this.bobActive = false;
      this._bobPhase = 0;
      this._rafId = null;

      this._imgs = {};
      Object.entries(VM_SCENES).forEach(([k, url]) => this._loadImg(`scene_${k}`, url));
      Object.entries(WEAPON_SPRITES).forEach(([k, cfg]) => this._loadImg(`vm_${k}`, cfg.url));
      Object.entries(RADAR_URLS).forEach(([k, url]) => this._loadImg(`radar_${k}`, url));
      Object.entries(HUD_ICON_URLS).forEach(([k, url]) => this._loadImg(`hud_${k}`, url));

      if (typeof ResizeObserver !== "undefined" && this.canvas) {
        this._ro = new ResizeObserver(() => this.render());
        this._ro.observe(this.canvas);
      }
    }

    _loadImg(key, url) {
      const img = new Image();
      img.onload = () => {
        this.render();
      };
      img.src = url;
      this._imgs[key] = img;
    }

    setScene(scene) {
      if (VM_SCENES[scene]) {
        this.scene = scene;
        this.render();
      }
    }

    setAspect(aspect) {
      if (ASPECT_MODES[aspect]) {
        this.aspect = aspect;
        this.render();
      }
    }

    setWeapon(weapon) {
      if (WEAPON_SPRITES[weapon]) {
        this.weapon = weapon;
        this.render();
      }
    }

    setBob(active) {
      this.bobActive = Boolean(active);
      if (this.bobActive && !this._rafId) {
        let last = performance.now();
        const step = (now) => {
          if (!this.bobActive) {
            this._rafId = null;
            return;
          }
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          const spd = Math.max(0.5, parseFloat(this.cvars.cl_viewmodel_shift_left_amt || "0.5"));
          this._bobPhase += dt * (4.2 + spd);
          this.render();
          this._rafId = requestAnimationFrame(step);
        };
        this._rafId = requestAnimationFrame(step);
      } else if (!this.bobActive) {
        this._bobPhase = 0;
        this.render();
      }
    }

    updateCvars(cvars) {
      this.cvars = cvars || {};
      this.render();
    }

    setState(cvars) {
      this.updateCvars(cvars);
    }

    setBobSim(active) {
      this.setBob(active);
    }

    _hudColor() {
      const idx = Math.max(0, Math.min(10, parseInt(this.cvars.cl_hud_color ?? "0", 10) || 0));
      return HUD_PALETTE[idx];
    }

    _drawHudTintedIcon(ctx, key, x, y, w, h, color) {
      const img = this._imgs[`hud_${key}`];
      if (!img || !img.complete || !img.naturalWidth) return;
      if (!color || color === "#ffffff") {
        ctx.drawImage(img, x, y, w, h);
        return;
      }
      if (!this._tintCanvas) {
        this._tintCanvas = document.createElement("canvas");
        this._tintCtx = this._tintCanvas.getContext("2d");
      }
      const tw = Math.max(1, Math.round(w * 2));
      const th = Math.max(1, Math.round(h * 2));
      this._tintCanvas.width = tw;
      this._tintCanvas.height = th;
      const tctx = this._tintCtx;
      tctx.clearRect(0, 0, tw, th);
      tctx.drawImage(img, 0, 0, tw, th);
      tctx.globalCompositeOperation = "source-in";
      tctx.fillStyle = color;
      tctx.fillRect(0, 0, tw, th);
      tctx.globalCompositeOperation = "source-over";
      ctx.drawImage(this._tintCanvas, x, y, w, h);
    }

    _drawSceneIntoBuffer(ctx, offW, offH, fullW, fullH) {
      const bg = this._imgs[`scene_${this.scene}`];
      if (bg && bg.complete && bg.naturalWidth > 0) {
        // Hor+ Source camera: 4:3 / 16:10 keep vertical FOV identical and center-crop sides from 16:9 source
        const scale = Math.max(fullW / bg.naturalWidth, offH / bg.naturalHeight);
        const dw = bg.naturalWidth * scale;
        const dh = bg.naturalHeight * scale;
        const sx = (offW - dw) / 2;
        const sy = (offH - dh) / 2;
        ctx.drawImage(bg, sx, sy, dw, dh);
      } else {
        ctx.fillStyle = "#171c22";
        ctx.fillRect(0, 0, offW, offH);
      }
    }

    _drawLiveViewmodel(ctx, offW, offH) {
      const vmCfg = WEAPON_SPRITES[this.weapon] || WEAPON_SPRITES.ak47;
      const vmImg = this._imgs[`vm_${this.weapon}`] || this._imgs.vm_ak47;
      if (!vmImg || !vmImg.complete || vmImg.naturalWidth === 0) return;

      const fov = Math.max(54, Math.min(68, parseFloat(this.cvars.viewmodel_fov ?? "68")));
      const ox = Math.max(-2.5, Math.min(2.5, parseFloat(this.cvars.viewmodel_offset_x ?? "2.5")));
      const oy = Math.max(-2.0, Math.min(2.0, parseFloat(this.cvars.viewmodel_offset_y ?? "0.0")));
      const oz = Math.max(-2.0, Math.min(2.0, parseFloat(this.cvars.viewmodel_offset_z ?? "-1.5")));
      const rightHand = parseInt(this.cvars.cl_righthand ?? "1", 10) !== 0;

      const bobLower = parseFloat(this.cvars.cl_bob_lower_amt ?? "5");
      const bobLat = parseFloat(this.cvars.cl_bobamt_lat ?? "0.1");
      const bobVert = parseFloat(this.cvars.cl_bobamt_vert ?? "0.1");
      const bobX = this.bobActive ? Math.sin(this._bobPhase) * (7.0 + bobLat * 28) : 0;
      const bobY = this.bobActive
        ? Math.abs(Math.cos(this._bobPhase)) * (4 + bobVert * 24) + Math.max(0, bobLower - 5) * 1.3
        : 0;

      // Exact bottom-shoulder pivot (offW/2, offH):
      // Scaling viewmodel_fov & offset_y relative to y=offH ensures arms NEVER lift above the screen bottom
      // and NEVER leave barcode stripes or empty voids at any FOV / X / Y / Z setting.
      const toRad = (d) => (d * Math.PI) / 180;
      const fovScale = Math.tan(toRad(68) / 2) / Math.tan(toRad(fov) / 2);
      const depthScale = 18.0 / (18.0 + oy * 0.7);
      const perspScale = Math.max(0.88, Math.min(1.30, fovScale * depthScale));

      const unitPx = offH / 1080;
      const bleedScale = this.weapon === "ak47" ? 1.15 : 1.09;
      const baseViewW = offH * (16 / 9);
      const drawW = baseViewW * bleedScale;
      const drawH = offH * bleedScale;

      // Guarantee sprite bottom edge strictly >= offH + 2px at every FOV/Y/Z combination
      const baseBottomY = offH * (bleedScale - 1.0) * 0.55 * perspScale;
      const maxUpPx = Math.max(0, baseBottomY - 2 * unitPx);
      const rawDz = (oz - -1.5) * -14.0 * unitPx;
      const clampedDz = Math.max(-maxUpPx, Math.min(24 * unitPx, rawDz + bobY));

      let dx = (ox - 2.5) * 24.0 * unitPx + bobX;
      if (this.weapon === "ak47") {
        // Keep AK buttstock right edge safely outside viewport right wall (zero right cut edge)
        const rightOverhang = (drawW * perspScale - offW) * 0.5 - 2 * unitPx;
        const maxLeftPx = Math.max(0, rightOverhang);
        dx = Math.max(-maxLeftPx, Math.min(36 * unitPx, dx));
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, offW, offH);
      ctx.clip();

      if (!rightHand) {
        ctx.translate(offW, 0);
        ctx.scale(-1, 1);
      }

      // Scale strictly around bottom center so arms remain grounded at y = offH across all FOV/Y settings
      ctx.translate(offW * 0.5 + dx, offH + clampedDz + baseBottomY);
      ctx.scale(perspScale, perspScale);

      ctx.drawImage(vmImg, -drawW * 0.5, -drawH, drawW, drawH);

      ctx.restore();
      return vmCfg;
    }

    _drawCrosshairInBuffer(ctx, offW, offH) {
      if (global.CalibreCrosshair && global.CalibreCrosshair.drawCrosshair) {
        global.CalibreCrosshair.drawCrosshair(ctx, offW / 2, offH / 2, this.cvars, {
          previewWidth: offW,
          previewHeight: offH,
        });
      }
    }

    _drawRealRadar(ctx, hudColor, bgAlpha, sx, sy, radarSize) {
      const radarSizePx = radarSize;
      const centerX = sx + radarSizePx / 2;
      const centerY = sy + radarSizePx / 2;
      const radarZoom = Math.max(0.25, Math.min(1.0, parseFloat(this.cvars.cl_radar_scale ?? "0.4")));
      const centered = parseInt(this.cvars.cl_radar_always_centered ?? "0", 10) !== 0;

      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, radarSizePx / 2, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = `rgba(14, 18, 22, ${Math.max(0.35, bgAlpha * 0.92)})`;
      ctx.fillRect(sx, sy, radarSizePx, radarSizePx);

      const radarImg = this._imgs[`radar_${this.scene}`] || this._imgs.radar_inferno;
      if (radarImg && radarImg.complete && radarImg.naturalWidth > 0) {
        const imgScale = 1.12 + radarZoom * 1.15;
        const dw = radarSizePx * imgScale;
        const dh = radarSizePx * imgScale;
        const shiftX = centered ? -dw * 0.06 : 0;
        const shiftY = centered ? -dh * 0.05 : 0;
        ctx.globalAlpha = 0.94;
        ctx.drawImage(radarImg, centerX - dw / 2 + shiftX, centerY - dh / 2 + shiftY, dw, dh);
        ctx.globalAlpha = 1;
      }

      const grad = ctx.createRadialGradient(centerX, centerY, radarSizePx * 0.3, centerX, centerY, radarSizePx * 0.52);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(6,8,12,0.55)");
      ctx.fillStyle = grad;
      ctx.fillRect(sx, sy, radarSizePx, radarSizePx);

      // Teammates + player FOV cone
      const iconScale = Math.max(0.5, Math.min(1.2, parseFloat(this.cvars.cl_radar_icon_scale_min ?? "0.7")));
      const dotR = 3.1 * (0.7 + iconScale * 0.45);
      const px = centerX + 5;
      const py = centerY + 12;

      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 20, py - 34);
      ctx.lineTo(px + 18, py - 34);
      ctx.closePath();
      ctx.fill();

      [
        { x: centerX - 18, y: centerY - 20, col: "#4cc9f0" },
        { x: centerX + 22, y: centerY - 12, col: "#ffd166" },
        { x: centerX + 12, y: centerY + 26, col: "#9b5de5" },
      ].forEach((m) => {
        ctx.fillStyle = m.col;
        ctx.beginPath();
        ctx.arc(m.x, m.y, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.85)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      ctx.fillStyle = "#5ef27a";
      ctx.beginPath();
      ctx.arc(px, py, dotR + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#080b0e";
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.restore();

      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radarSizePx / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radarSizePx / 2 - 2.2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = "700 9px 'Inter', sans-serif";
      ctx.fillStyle = "rgba(235, 241, 248, 0.9)";
      ctx.textAlign = "left";
      ctx.fillText(
        this.scene === "dust2"
          ? "A Long"
          : this.scene === "nuke"
          ? "Outside"
          : this.scene === "mirage"
          ? "A Site"
          : this.scene === "cache"
          ? "Mid"
          : "Banana",
        sx + 4,
        sy + radarSizePx + 12
      );

      if (parseInt(this.cvars.cl_hud_bomb_under_radar ?? "1", 10) !== 0) {
        this._drawHudTintedIcon(ctx, "c4", sx + 10, sy + radarSizePx + 18, 22, 16, "#ff4d58");
      }
      void hudColor;
    }

    _drawHudOverlay(ctx, trueOffW, trueOffH, vmCfg) {
      const uiScale = trueOffH / 540;
      const offW = trueOffW / uiScale;
      const offH = 540;
      ctx.save();
      ctx.scale(uiScale, uiScale);
      const hudScale = Math.max(0.5, Math.min(0.95, parseFloat(this.cvars.hud_scaling ?? "0.85")));
      const safeX = Math.max(0.85, Math.min(1.0, parseFloat(this.cvars.safezonex ?? "0.95")));
      const safeY = Math.max(0.85, Math.min(1.0, parseFloat(this.cvars.safezoney ?? "0.95")));
      const bgAlpha = Math.max(0, Math.min(1, parseFloat(this.cvars.cl_hud_background_alpha ?? "0.5")));
      const showNumericAlive = parseInt(this.cvars.cl_hud_playercount_showcount ?? "1", 10) !== 0;
      const playercountBottom = parseInt(this.cvars.cl_hud_playercount_pos ?? "0", 10) !== 0;
      const showLoadout = parseInt(this.cvars.cl_showloadout ?? "1", 10) !== 0;
      const showHealthBar = parseInt(this.cvars.cl_hud_healthammo_style ?? "0", 10) === 0;
      const radarSizeCvar = Math.max(0.8, Math.min(1.3, parseFloat(this.cvars.cl_hud_radar_scale ?? "1.1")));
      const hudColor = this._hudColor();

      const sx = Math.round(((1 - safeX) * offW) / 2) + 12;
      const sy = Math.round(((1 - safeY) * offH) / 2) + 10;

      // 1. REAL CS:GO RADAR
      const radarSize = Math.round(98 * radarSizeCvar * (0.72 + hudScale * 0.28));
      this._drawRealRadar(ctx, hudColor, bgAlpha, sx, sy, radarSize);

      // 2. PLAYER COUNT & ROUND TIMER
      const pcY = playercountBottom ? offH - sy - 42 : sy;
      ctx.textAlign = "center";
      if (showNumericAlive) {
        const bw = 42 * hudScale;
        const bh = 30 * hudScale;
        ctx.fillStyle = `rgba(12, 16, 22, ${0.42 + bgAlpha * 0.45})`;
        ctx.fillRect(offW / 2 - bw - 28, pcY, bw, bh);
        ctx.fillRect(offW / 2 + 28, pcY, bw, bh);
        ctx.fillStyle = `rgba(10, 14, 19, ${0.52 + bgAlpha * 0.4})`;
        ctx.fillRect(offW / 2 - 26, pcY, 52, bh);

        ctx.font = `700 ${Math.round(17 * hudScale)}px 'JetBrains Mono', monospace`;
        ctx.fillStyle = "#7ec4ff";
        ctx.fillText("5", offW / 2 - 28 - bw / 2, pcY + bh * 0.69);
        ctx.fillStyle = "#f2c179";
        ctx.fillText("5", offW / 2 + 28 + bw / 2, pcY + bh * 0.69);

        ctx.font = `700 ${Math.round(13 * hudScale)}px 'JetBrains Mono', monospace`;
        ctx.fillStyle = "#eef2f6";
        ctx.fillText("1:44", offW / 2, pcY + 13 * hudScale);
        ctx.font = `700 ${Math.round(9 * hudScale)}px 'JetBrains Mono', monospace`;
        ctx.fillStyle = "rgba(255,255,255,0.62)";
        ctx.fillText("11 : 9", offW / 2, pcY + 25 * hudScale);
      } else {
        const slot = 18 * hudScale;
        ctx.fillStyle = `rgba(12, 16, 22, ${0.48 + bgAlpha * 0.42})`;
        ctx.fillRect(offW / 2 - 24, pcY, 48, 26 * hudScale);
        ctx.font = `700 ${Math.round(12 * hudScale)}px 'JetBrains Mono', monospace`;
        ctx.fillStyle = "#eef2f6";
        ctx.fillText("1:44", offW / 2, pcY + 16 * hudScale);
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = `rgba(92,162,255,${0.25 + bgAlpha * 0.35})`;
          ctx.fillRect(offW / 2 - 28 - (i + 1) * (slot + 2), pcY, slot, slot);
          ctx.fillStyle = `rgba(255,180,82,${0.25 + bgAlpha * 0.35})`;
          ctx.fillRect(offW / 2 + 28 + i * (slot + 2), pcY, slot, slot);
        }
      }

      // 3. HEALTH & ARMOR
      const panelH = Math.round(36 * hudScale);
      const hy = offH - sy - panelH;
      const healthW = Math.round(178 * hudScale);
      const gradL = ctx.createLinearGradient(sx, 0, sx + healthW, 0);
      gradL.addColorStop(0, `rgba(10, 14, 18, ${0.42 + bgAlpha * 0.45})`);
      gradL.addColorStop(1, "rgba(10, 14, 18, 0)");
      ctx.fillStyle = gradL;
      ctx.fillRect(sx, hy, healthW, panelH);

      const icSize = Math.round(17 * hudScale);
      this._drawHudTintedIcon(ctx, "health", sx + 10, hy + (panelH - icSize) / 2, icSize, icSize, hudColor.fill);
      ctx.font = `700 ${Math.round(23 * hudScale)}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = hudColor.fill;
      ctx.textAlign = "left";
      ctx.fillText("100", sx + 15 + icSize, hy + panelH * 0.72);
      if (showHealthBar) {
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.fillRect(sx + 10, hy + panelH - 5, Math.round(62 * hudScale), 2.5);
        ctx.fillStyle = hudColor.fill;
        ctx.fillRect(sx + 10, hy + panelH - 5, Math.round(62 * hudScale), 2.5);
      }

      const armX = sx + Math.round(92 * hudScale);
      this._drawHudTintedIcon(ctx, "armor", armX, hy + (panelH - icSize) / 2, icSize, icSize, hudColor.fill);
      ctx.fillText("100", armX + icSize + 5, hy + panelH * 0.72);

      // 4. WEAPON CARD & AMMO
      const ammoW = Math.round(166 * hudScale);
      const ax = offW - sx - ammoW;
      const gradR = ctx.createLinearGradient(ax, 0, ax + ammoW, 0);
      gradR.addColorStop(0, "rgba(10, 14, 18, 0)");
      gradR.addColorStop(1, `rgba(10, 14, 18, ${0.42 + bgAlpha * 0.45})`);
      ctx.fillStyle = gradR;
      ctx.fillRect(ax, hy, ammoW, panelH);

      ctx.textAlign = "right";
      ctx.font = `700 ${Math.round(23 * hudScale)}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = hudColor.fill;
      if (vmCfg.reserve) {
        ctx.fillText(vmCfg.mag, offW - sx - 44 * hudScale, hy + panelH * 0.72);
        ctx.font = `700 ${Math.round(14 * hudScale)}px 'JetBrains Mono', monospace`;
        ctx.fillStyle = "rgba(220,230,242,0.72)";
        ctx.fillText(`/ ${vmCfg.reserve}`, offW - sx - 12, hy + panelH * 0.69);
      } else {
        ctx.fillText(vmCfg.mag, offW - sx - 16, hy + panelH * 0.72);
      }

      if (showLoadout) {
        const iconY = hy - 22 * hudScale;
        this._drawHudTintedIcon(
          ctx,
          vmCfg.icon,
          offW - sx - 64 * hudScale,
          iconY,
          56 * hudScale,
          19 * hudScale,
          hudColor.fill
        );
        const inv = ["smoke", "flash", "he", "molly"];
        inv.forEach((gk, idx) => {
          this._drawHudTintedIcon(
            ctx,
            gk,
            offW - sx - (idx + 1) * (20 * hudScale) - 58 * hudScale,
            iconY + 2,
            15 * hudScale,
            15 * hudScale,
            "rgba(225,235,245,0.68)"
          );
        });
      }

      // 5. MONEY WIDGET
      ctx.fillStyle = `rgba(10, 14, 18, ${0.35 + bgAlpha * 0.35})`;
      ctx.fillRect(sx, sy + radarSize + 44, Math.round(78 * hudScale), Math.round(24 * hudScale));
      ctx.textAlign = "left";
      ctx.font = `700 ${Math.round(14 * hudScale)}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = hudColor.fill;
      ctx.fillText("$4750", sx + 8, sy + radarSize + 61);

      // 6. NET GRAPH
      if (parseInt(this.cvars.net_graph ?? "0", 10) !== 0) {
        const proportional = parseInt(this.cvars.net_graphproportionalfont ?? "0", 10) !== 0;
        const pos = parseInt(this.cvars.net_graphpos ?? "1", 10);
        const ngFont = proportional ? "10.5px 'JetBrains Mono', monospace" : "9px 'JetBrains Mono', monospace";
        const ngX = pos === 1 ? offW - sx - 6 : pos === 2 ? offW / 2 : sx + 6;
        const align = pos === 1 ? "right" : pos === 2 ? "center" : "left";
        const ngY = offH - sy - panelH - (showLoadout ? 38 : 16);

        ctx.font = ngFont;
        ctx.textAlign = align;
        ctx.fillStyle = "rgba(0,0,0,0.75)";
        ctx.fillText("fps: 398  var: 0.2 ms  ping: 14 ms", ngX + 1, ngY + 1);
        ctx.fillText("loss: 0%  choke: 0%  tick: 128.0", ngX + 1, ngY + 12);
        ctx.fillStyle = "rgba(220, 232, 240, 0.88)";
        ctx.fillText("fps: 398  var: 0.2 ms  ping: 14 ms", ngX, ngY);
        ctx.fillText("loss: 0%  choke: 0%  tick: 128.0", ngX, ngY + 11);
      }
      ctx.restore();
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
      if (!ctx || !w || !h) return;

      const mode = ASPECT_MODES[this.aspect] || ASPECT_MODES["16:9"];
      const aspectRatio = mode.offW / mode.offH;
      const offH = h;
      const offW = Math.round(offH * aspectRatio);
      if (this._offCanvas.width !== offW || this._offCanvas.height !== offH) {
        this._offCanvas.width = offW;
        this._offCanvas.height = offH;
      }

      const octx = this._offCtx;
      octx.clearRect(0, 0, offW, offH);

      // 1-3: Render world + viewmodel + HUD into full 1080p aspect framebuffer
      this._drawSceneIntoBuffer(octx, offW, offH, w, h);
      const vmCfg = this._drawLiveViewmodel(octx, offW, offH) || WEAPON_SPRITES[this.weapon] || WEAPON_SPRITES.ak47;
      this._drawHudOverlay(octx, offW, offH, vmCfg);

      // 4: Blit game framebuffer onto 1920x1080 display monitor
      ctx.fillStyle = "#06080b";
      ctx.fillRect(0, 0, w, h);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      if (mode.stretch || offW === w) {
        ctx.drawImage(this._offCanvas, 0, 0, w, h);
      } else {
        const drawW = Math.round(h * (offW / offH));
        const barLeft = Math.round((w - drawW) / 2);
        ctx.drawImage(this._offCanvas, barLeft, 0, drawW, h);

        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(barLeft + 1, 0);
        ctx.lineTo(barLeft + 1, h);
        ctx.moveTo(w - barLeft - 1, 0);
        ctx.lineTo(w - barLeft - 1, h);
        ctx.stroke();
      }

      // 5: Render crosshair AFTER stretch onto crisp 1920x1080 integer grid (zero double-blur)
      if (global.CalibreCrosshair && global.CalibreCrosshair.drawCrosshair) {
        const stretchX = mode.stretch ? w / offW : 1.0;
        global.CalibreCrosshair.drawCrosshair(ctx, Math.round(w / 2), Math.round(h / 2), this.cvars, {
          previewWidth: w,
          previewHeight: h,
          stretchX,
        });
      }
    }
  }

  global.CALIBRE_HUD_PALETTE = Object.fromEntries(HUD_PALETTE.map((c, i) => [String(i), c.fill]));
  global.ViewmodelStage = ViewmodelStage;
  global.CalibreViewmodelStage = ViewmodelStage;
})(window);
