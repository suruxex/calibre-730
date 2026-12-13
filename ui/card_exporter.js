/* High-Resolution 1200x630 PNG Config Profile Card Renderer */
(function (global) {
  "use strict";

  function formatCrosshairCvars(cvars) {
    return [
      `gap ${cvars.cl_crosshairgap ?? "-2"}`,
      `len ${cvars.cl_crosshairsize ?? "2.5"}`,
      `thick ${cvars.cl_crosshairthickness ?? "0.8"}`,
      `dot ${cvars.cl_crosshairdot ?? "0"}`,
    ].join("  ·  ");
  }

  function computeSensitivityTelemetry(cvars, dpi) {
    const sens = Math.max(0.05, parseFloat(cvars.sensitivity ?? "1.2") || 1.2);
    const yaw = parseFloat(cvars.m_yaw ?? "0.022") || 0.022;
    const rawInput = parseInt(cvars.m_rawinput ?? "1", 10) !== 0;
    const edpi = Math.round(dpi * sens);
    const cm360 = (360 / (yaw * sens * dpi)) * 2.54;
    return {
      sens: sens.toFixed(2),
      dpi,
      edpi,
      cm360: cm360.toFixed(1),
      rawInput: rawInput ? "RAW ON" : "RAW OFF",
      yaw: yaw.toFixed(3),
    };
  }

  function renderProfileCard(state, lang) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");

    const cvars = state.cvars || state.parsed?.cvars || {};
    const binds = state.binds || state.parsed?.binds || {};
    const videoVals = state.video?.values || {};
    const dpi = state.mouseDpi || state.dpi || 800;
    let shareCode = state.shareCode || document.getElementById("sharecode-input")?.value || "";
    if (!shareCode && global.CalibreShareCode && global.CalibreShareCode.encodeShareCode) {
      try {
        shareCode = global.CalibreShareCode.encodeShareCode(cvars);
      } catch (_) {}
    }
    if (!shareCode) shareCode = "—";
    const fname = state.activeFileName || state.activeFile?.name || "autoexec.cfg";
    const profileLabel =
      fname.replace(/\.cfg$/i, "").toUpperCase() +
      " // CS:GO LEGACY";

    // Architectural Dark Slate Surface
    const bgGrad = ctx.createLinearGradient(0, 0, 1200, 630);
    bgGrad.addColorStop(0, "#151920");
    bgGrad.addColorStop(0.55, "#191f28");
    bgGrad.addColorStop(1, "#12161c");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 630);

    // Subtle Optical Technical Grid
    ctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
    ctx.lineWidth = 1;
    for (let x = 40; x < 1200; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 630);
      ctx.stroke();
    }
    for (let y = 40; y < 630; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1200, y);
      ctx.stroke();
    }

    // Outer Hairline + Orange Top Telemetry Strip
    ctx.strokeStyle = "rgba(255, 255, 255, 0.11)";
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 1152, 582);

    ctx.fillStyle = "#ff821c";
    ctx.fillRect(24, 24, 1152, 4);

    // Header Branding
    ctx.textAlign = "left";
    ctx.fillStyle = "#ff821c";
    ctx.font = "800 13px 'JetBrains Mono', monospace";
    ctx.fillText("CALIBRE // 730   OPTICAL TELEMETRY PROFILE", 56, 68);

    ctx.fillStyle = "#eef3f8";
    ctx.font = "800 32px 'Inter', 'Segoe UI', sans-serif";
    ctx.fillText(profileLabel, 56, 108);

    ctx.textAlign = "right";
    ctx.fillStyle = "#8996a8";
    ctx.font = "600 13px 'JetBrains Mono', monospace";
    const dateStr = new Date().toISOString().slice(0, 10);
    ctx.fillText(`APP_ID 730  ·  SOURCE ENGINE  ·  ${dateStr}`, 1144, 68);

    // Share Code Badge Top-Right
    ctx.fillStyle = "#0e1218";
    ctx.fillRect(760, 82, 384, 38);
    ctx.strokeStyle = "rgba(255, 130, 28, 0.45)";
    ctx.lineWidth = 1;
    ctx.strokeRect(760, 82, 384, 38);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff9b45";
    ctx.font = "700 15px 'JetBrains Mono', monospace";
    ctx.fillText(shareCode, 952, 106);

    // Left Optical Crosshair Scope Box
    const boxX = 56;
    const boxY = 148;
    const boxW = 356;
    const boxH = 380;

    ctx.fillStyle = "#10141a";
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    // Scope Reticle Backdrop + Crosshair render
    const cx = boxX + boxW / 2;
    const cy = boxY + 158;
    const rGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 145);
    rGrad.addColorStop(0, "rgba(42, 54, 68, 0.55)");
    rGrad.addColorStop(1, "rgba(16, 20, 26, 0.1)");
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 140, 0, Math.PI * 2);
    ctx.fill();

    // Subtle calibration rings
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    [45, 95, 135].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    if (global.CalibreCrosshair && global.CalibreCrosshair.drawCrosshair) {
      global.CalibreCrosshair.drawCrosshair(ctx, cx, cy, cvars, {
        previewWidth: 1280,
        previewHeight: 720,
      });
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#8996a8";
    ctx.font = "700 11px 'JetBrains Mono', monospace";
    ctx.fillText(lang === "en" ? "CROSSHAIR OPTICS" : "ОПТИКА ПРИЦЕЛА", cx, boxY + 320);
    ctx.fillStyle = "#d9e2ec";
    ctx.font = "600 13px 'JetBrains Mono', monospace";
    ctx.fillText(formatCrosshairCvars(cvars), cx, boxY + 344);

    // Right Columns: Telemetry Rows (Sensitivity, Viewmodel, Video, Binds)
    const rx = 444;
    const rw = 700;

    function drawSection(title, x, y, w, h, rows) {
      ctx.fillStyle = "rgba(16, 20, 26, 0.72)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);

      ctx.fillStyle = "#ff821c";
      ctx.textAlign = "left";
      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.fillText(title, x + 16, y + 24);

      const colW = w / Math.max(1, rows.length);
      rows.forEach((r, idx) => {
        const px = x + 16 + idx * colW;
        ctx.fillStyle = "#7b8798";
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillText(r.k, px, y + 50);
        ctx.fillStyle = r.accent ? "#ff9b45" : "#edf2f7";
        ctx.font = "700 20px 'JetBrains Mono', monospace";
        ctx.fillText(String(r.v), px, y + 78);
      });
    }

    const telem = computeSensitivityTelemetry(cvars, dpi);
    drawSection(
      lang === "en" ? "MOUSE & AIM TELEMETRY" : "МЫШЬ И СЕНСА",
      rx,
      148,
      rw,
      98,
      [
        { k: "DPI", v: telem.dpi },
        { k: "SENS", v: telem.sens },
        { k: "eDPI", v: telem.edpi, accent: true },
        { k: "CM / 360°", v: telem.cm360 },
        { k: "INPUT", v: telem.rawInput },
      ]
    );

    const hand = parseInt(cvars.cl_righthand ?? "1", 10) !== 0 ? "RIGHT" : "LEFT";
    drawSection(
      lang === "en" ? "VIEWMODEL & CAMERA" : "РУКИ И VIEWMODEL",
      rx,
      262,
      rw,
      98,
      [
        { k: "FOV", v: cvars.viewmodel_fov ?? "68" },
        { k: "OFFSET X", v: cvars.viewmodel_offset_x ?? "2.5" },
        { k: "OFFSET Y", v: cvars.viewmodel_offset_y ?? "0" },
        { k: "OFFSET Z", v: cvars.viewmodel_offset_z ?? "-1.5" },
        { k: "HAND", v: hand, accent: true },
      ]
    );

    const resW = videoVals["setting.defaultres"] || "1280";
    const resH = videoVals["setting.defaultresheight"] || "960";
    const aspectIdx = String(videoVals["setting.aspectratiomode"] ?? "0");
    const aspectStr = aspectIdx === "0" ? "4:3" : aspectIdx === "2" ? "16:10" : "16:9";
    const msaa = `${videoVals["setting.mat_antialias"] ?? "4"}x`;
    const shadowMap = { "0": "V.LOW", "1": "LOW", "2": "MED", "3": "HIGH" };
    const shadowStr = shadowMap[String(videoVals["setting.csm_quality_level"] ?? "3")] || "HIGH";

    drawSection(
      lang === "en" ? "VIDEO & RENDER (video.txt)" : "ГРАФИКА И РАЗРЕШЕНИЕ",
      rx,
      376,
      rw,
      98,
      [
        { k: "RESOLUTION", v: `${resW}×${resH}`, accent: true },
        { k: "ASPECT", v: aspectStr },
        { k: "MSAA", v: msaa },
        { k: "SHADOWS", v: shadowStr },
        { k: "RATES", v: cvars.rate ?? "786432" },
      ]
    );

    // Compact Key Binds Strip (clipped cleanly with readable tokens)
    const bindPairs = Object.entries(binds).slice(0, 6);
    ctx.save();
    ctx.fillStyle = "rgba(16, 20, 26, 0.72)";
    ctx.fillRect(rx, 490, rw, 56);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.strokeRect(rx, 490, rw, 56);
    ctx.beginPath();
    ctx.rect(rx + 8, 490, rw - 16, 56);
    ctx.clip();

    ctx.textAlign = "left";
    ctx.fillStyle = "#ff821c";
    ctx.font = "700 10.5px 'JetBrains Mono', monospace";
    ctx.fillText("KEYBINDS", rx + 16, 513);

    let bx = rx + 16;
    ctx.font = "600 11.5px 'JetBrains Mono', monospace";
    bindPairs.forEach(([k, cmd]) => {
      const cleanCmd = String(cmd).replace("use weapon_", "").slice(0, 12);
      const label = `[${k.toUpperCase()}] ${cleanCmd}`;
      const tw = ctx.measureText(label).width;
      if (bx + tw > rx + rw - 18) return;
      ctx.fillStyle = "#c9d4e2";
      ctx.fillText(label, bx, 534);
      bx += tw + 18;
    });
    if (!bindPairs.length) {
      ctx.fillStyle = "#6c7888";
      ctx.fillText("no custom keybinds bound", bx, 534);
    }
    ctx.restore();

    // Bottom Copyright Lock Bar
    ctx.textAlign = "left";
    ctx.fillStyle = "#707d8f";
    ctx.font = "600 12px 'Inter', sans-serif";
    ctx.fillText("© 2026. Mao Novikov. All rights reserved.", 56, 584);

    ctx.textAlign = "right";
    ctx.fillStyle = "#5c6878";
    ctx.font = "600 12px 'JetBrains Mono', monospace";
    ctx.fillText("CALIBRE // 730 CONFIG BENCH", 1144, 584);

    return canvas;
  }

  async function copyCardToClipboard(state, lang) {
    const canvas = renderProfileCard(state, lang);
    return new Promise((resolve, reject) => {
      canvas.toBlob(async (blob) => {
        if (!blob) {
          reject(new Error("Canvas PNG generation failed"));
          return;
        }
        try {
          if (navigator.clipboard && window.ClipboardItem) {
            await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
            resolve(true);
            return;
          }
          reject(new Error("ClipboardItem PNG API unavailable"));
        } catch (err) {
          reject(err);
        }
      }, "image/png");
    });
  }

  function exportCardDataUrl(state, lang) {
    const canvas = renderProfileCard(state, lang);
    return canvas.toDataURL("image/png");
  }

  global.CalibreCardExporter = {
    renderProfileCard,
    copyCardToClipboard,
    exportCardDataUrl,
  };
})(window);
