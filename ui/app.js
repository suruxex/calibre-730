// CALIBRE // 730 — Main Application Controller

(function () {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const SECTION_ICONS = {
    aim: '<svg class="prop-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="8" cy="8" r="5"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2"/></svg>',
    crosshair: '<svg class="prop-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2v4M8 10v4M2 8h4M10 8h4"/></svg>',
    viewmodel: '<svg class="prop-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="4" width="12" height="8" rx="1"/><path d="M8 8l4 3"/></svg>',
    hud: '<svg class="prop-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="2.5" width="12" height="11" rx="1.5"/><circle cx="5.5" cy="6" r="1.5"/><path d="M4 11h8"/></svg>',
    netcode: '<svg class="prop-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 9h2.5l1.5-4 2.5 6.5 2-4 1.5 1.5H14"/></svg>',
    audio: '<svg class="prop-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M3 6.5h2.5L9 3.5v9l-3.5-3H3z"/><path d="M11.5 5.5a3.5 3.5 0 0 1 0 5"/></svg>',
    engine: '<svg class="prop-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="3" width="10" height="10" rx="1.5"/><path d="M6 6h4v4H6z"/></svg>',
  };

  const SECTION_COLORS = {
    aim: "#4CA3FF",
    crosshair: "#FF8C2A",
    viewmodel: "#4CA3FF",
    hud: "#2CE59B",
    netcode: "#4CA3FF",
    audio: "#2CE59B",
    engine: "#A87BFF",
  };

  const state = {
    lang: "ru",
    mode: "player",
    activeTab: "reticle",
    mergeScope: "crosshair_vm",
    serializeMode: "organized",
    codeView: "code",
    ensureHostWriteconfig: true,

    catalog: [],
    catalogByName: {},
    proPresets: [],
    recipes: [],
    launchFlags: [],
    selectedLaunchFlags: new Set(["-novid", "-tickrate 128", "+exec autoexec.cfg", "-nojoy"]),

    environment: null,
    backups: [],

    activeFilePath: "",
    activeFileName: "autoexec.cfg",
    isVirtual: true,
    diskRawText: "",
    bufferRawText: "",
    dirty: false,

    cvars: {},
    initialCrosshairCvars: {},
    binds: {},
    aliases: {},
    customLines: [],
    diagnostics: [],

    selectedKey: "SPACE",
    listeningKey: false,
    mouseDpi: 800,
    simFiring: false,
    simMoving: false,
    viewMode: "panorama",

    preferences: { auto_backup_consent: "unset", notifications_enabled: true, netcon_port: 2121 },
    netconConnected: false,
    netconAutoPush: false,
    videoCatalog: [],
    videoPresets: {},
    video: { path: "", exists: false, raw_text: "", original_raw: "", values: {} },
    pendingSave: null,
  };

  let netconPushTimer = null;
  let lastDiff = { changed: false, added: 0, removed: 0, lines: [] };

  let viewfinder = null;
  let vmStage = null;
  let serializeTimer = null;
  let parseRawTimer = null;
  let oscPhase = 0;

  function t(key) {
    const dict = window.CALIBRE_I18N[state.lang] || window.CALIBRE_I18N.en;
    return dict[key] || key;
  }

  function toast(msg, kind = "ok", bypassMute = false) {
    if (!bypassMute && state.preferences && state.preferences.notifications_enabled === false && kind !== "error") {
      return;
    }
    const stack = $("#toast-stack");
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 2800);
  }

  async function api(path, body = null) {
    const opts = body === null
      ? { method: "GET" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        };
    const res = await fetch(path, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function applyLocale() {
    $("#btn-lang").textContent = state.lang.toUpperCase();
    $$("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    renderAllControls();
    renderMacrosAndAliases();
    renderLaunchFlags();
    renderVideoEditor();
    renderArchiveCards();
    renderDiagnosticsModal();
    updateVmLiveSpec();
    updateNetconBadge();
    if (typeof syncCrosshairViewportUI === "function") syncCrosshairViewportUI();
  }

  function setMode(mode) {
    state.mode = mode;
    document.body.classList.toggle("pro-mode", mode === "pro");
    $$("#mode-switch .depth-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === mode);
    });
    renderAllControls();
  }

  function setActiveTab(tab) {
    state.activeTab = tab;
    $$(".spine-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    $$(".studio-pane").forEach((p) => p.classList.toggle("active", p.id === `pane-${tab}`));
    if (tab === "viewmodel" && vmStage) vmStage.render();
  }

  function updateDirtyUI() {
    const isDirty = state.bufferRawText !== state.diskRawText || state.isVirtual;
    state.dirty = isDirty;
    $("#dirty-dot").classList.toggle("dirty", isDirty);
    $("#btn-save").classList.toggle("dirty", isDirty);
    const revBtn = $("#btn-revert");
    if (revBtn) revBtn.classList.toggle("hidden", !(state.bufferRawText !== state.diskRawText && !state.isVirtual));
    $("#active-file-name").textContent = state.activeFileName || "autoexec.cfg";
    let origin = "LOCAL";
    if (state.activeFilePath.toLowerCase().includes("userdata")) origin = "STEAM USER";
    else if (state.activeFilePath.toLowerCase().includes("csgo\\cfg")) origin = "GAME CFG";
    $("#active-file-origin").textContent = origin;
    const pathBar = $("#active-file-path-bar");
    if (pathBar) pathBar.textContent = state.activeFilePath || state.activeFileName;
  }

  function getCvarValue(name) {
    if (state.cvars[name] !== undefined && state.cvars[name] !== "") {
      return state.cvars[name];
    }
    const meta = state.catalogByName[name];
    return meta ? meta.default : "";
  }

  function setCvarValue(name, value, skipSerialize = false) {
    state.cvars[name] = String(value);
    if ((name.startsWith("cl_crosshair") || name === "cl_fixedcrosshairgap") && viewfinder) {
      viewfinder.setState(buildEffectiveCvars());
      if (vmStage) vmStage.setState(buildEffectiveCvars());
      syncShareCodeField();
      updateCrosshairBadge();
    }
    if ((name.startsWith("viewmodel_") || name.startsWith("cl_hud") || name.startsWith("cl_radar") || name === "hud_scaling" || name === "cl_righthand" || name === "cl_showloadout" || name.startsWith("net_graph")) && vmStage) {
      vmStage.setState(buildEffectiveCvars());
      updateVmLiveSpec();
    }
    if (!skipSerialize && state.netconConnected && state.netconAutoPush) {
      queueNetconCvarPush(name, value);
    }
    if (["m_yaw", "sensitivity", "zoom_sensitivity_ratio_mouse"].includes(name)) {
      updateBallisticsUI();
    }
    if (["rate", "cl_updaterate", "cl_cmdrate", "cl_interp_ratio", "cl_interp", "fps_max", "mm_dedicated_search_maxping"].includes(name)) {
      updateNetTelemetryUI();
    }
    if (["snd_mixahead", "snd_front_headphone_position", "snd_rear_headphone_position", "snd_headphone_pan_exponent", "volume"].includes(name)) {
      updateAudioPolarUI();
    }
    if (!skipSerialize) scheduleSerialize();
  }

  function buildEffectiveCvars() {
    const eff = {};
    for (const item of state.catalog) {
      eff[item.name] = state.cvars[item.name] !== undefined ? state.cvars[item.name] : item.default;
    }
    return { ...eff, ...state.cvars };
  }

  function syncShareCodeField() {
    const input = $("#sharecode-input");
    if (!input || document.activeElement === input) return;
    try {
      input.value = window.CalibreShareCode.encodeShareCode(buildEffectiveCvars());
    } catch (_) {}
  }

  function updateCrosshairBadge() {
    const st = parseInt(getCvarValue("cl_crosshairstyle"), 10);
    const names = {
      0: "STYLE 0 · DEFAULT",
      1: "STYLE 1 · STATIC",
      2: "STYLE 2 · SPLIT",
      3: "STYLE 3 · DYNAMIC",
      4: "STYLE 4 · STATIC",
      5: "STYLE 5 · HYBRID",
    };
    const scaleTag = state.viewMode === "panorama" ? "1:1 1080p" : "16:9";
    $("#vf-style-badge").textContent = `${names[st] || `STYLE ${st}`} · ${scaleTag}`;
  }

  let _lastMetricKey = "";
  function updatePanoramaMetricsUI(m) {
    if (!m) return;
    const key = `${m.lenPx}|${m.thickPx}|${m.gapPx}|${m.outlinePx}|${m.style}`;
    if (key === _lastMetricKey) return;
    _lastMetricKey = key;
    const lEl = $("#pm-len");
    const tEl = $("#pm-thick");
    const gEl = $("#pm-gap");
    const oEl = $("#pm-outline");
    if (lEl) lEl.textContent = `${m.lenPx} px`;
    if (tEl) tEl.textContent = `${m.thickPx} px`;
    if (gEl) gEl.textContent = `${m.gapPx} px`;
    if (oEl) oEl.textContent = `${m.outlinePx} px`;
  }

  function syncCrosshairViewportUI() {
    if (!viewfinder) return;
    const isPano = state.viewMode === "panorama";
    const frame = $("#reticle-viewport-frame");
    if (frame) frame.classList.toggle("pano-mode", isPano);
    const scopeRow = $("#pano-scope-row");
    if (scopeRow) scopeRow.classList.toggle("hidden", !isPano);

    $$("#view-mode-switcher .v-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.vmode === state.viewMode);
    });
    $$("#map-switcher .v-pill.full-only").forEach((b) => {
      b.classList.toggle("hidden", isPano);
    });
    $$("#map-switcher .v-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.map === viewfinder.map);
    });

    const loupe = $("#loupe-frame");
    const slot = isPano ? $("#pano-loupe-slot") : $("#full-loupe-slot");
    if (loupe && slot && loupe.parentElement !== slot) {
      slot.appendChild(loupe);
    }
    const scLbl = $("#loupe-scale-label");
    if (scLbl) scLbl.textContent = isPano ? "4×" : "2.5×";
    const btnLoupe = $("#btn-loupe");
    if (btnLoupe) btnLoupe.textContent = isPano ? "4× Loupe" : "2.5× Loupe";

    const cap = $("#pano-scene-caption");
    if (cap && isPano) {
      const info = viewfinder.getPanoramaInfo();
      const mapCode = info.key === "office" ? "CS_OFFICE" : `DE_${info.key.toUpperCase()}`;
      cap.textContent = `CS:GO LEGACY PANORAMA · ${mapCode} (-${info.left} / -${info.top})`;
    }

    const mvBtn = $("#btn-cycle-move");
    if (mvBtn) {
      const mMap = {
        stationary: "move_stationary",
        walk: "move_walk",
        run: "move_run",
        crouch: "move_crouch",
      };
      mvBtn.textContent = t(mMap[viewfinder.moveState] || "move_stationary");
      mvBtn.classList.toggle("active", viewfinder.moveState !== "stationary");
    }
    updateCrosshairBadge();
  }

  function updateBallisticsUI() {
    const sens = parseFloat(getCvarValue("sensitivity")) || 1.8;
    const zoom = parseFloat(getCvarValue("zoom_sensitivity_ratio_mouse")) || 1.0;
    const yaw = Math.max(0.005, parseFloat(getCvarValue("m_yaw")) || 0.022);
    const dpi = Math.max(100, parseFloat(state.mouseDpi) || 800);
    const edpi = Math.round(dpi * sens);
    const zoomEdpi = Math.round(edpi * zoom);
    const in360 = 360 / (yaw * edpi);
    const cm360 = in360 * 2.54;

    $("#calc-edpi").textContent = String(edpi);
    $("#calc-cm360").textContent = `${cm360.toFixed(1)} cm`;
    $("#calc-in360").textContent = `${in360.toFixed(1)} in`;
    $("#calc-zoom-edpi").textContent = String(zoomEdpi);

    const pct = Math.max(4, Math.min(96, ((edpi - 300) / (2000 - 300)) * 92 + 4));
    $("#spectrum-you").style.left = `${pct.toFixed(1)}%`;
  }

  function updateNetTelemetryUI() {
    const updaterate = Math.max(1, parseFloat(getCvarValue("cl_updaterate")) || 128);
    const ratio = parseFloat(getCvarValue("cl_interp_ratio")) || 1;
    const manualInterp = parseFloat(getCvarValue("cl_interp")) || 0;
    const rate = parseFloat(getCvarValue("rate")) || 786432;
    const fpsMaxRaw = parseInt(getCvarValue("fps_max") ?? "400", 10);
    const fpsMax = Number.isNaN(fpsMaxRaw) ? 400 : fpsMaxRaw;

    const autoInterpMs = (ratio / updaterate) * 1000;
    const interpMs = manualInterp > 0 ? Math.max(autoInterpMs, manualInterp * 1000) : autoInterpMs;
    const mbps = (rate * 8) / 1_000_000;
    const tickBudget = 1000 / updaterate;

    const setText = (sel, txt) => { const el = $(sel); if (el) el.textContent = txt; };
    setText("#net-interp-ms", `${interpMs.toFixed(1)} ms`);
    setText("#net-mbps", `${mbps.toFixed(2)} Mbps`);
    setText("#net-tick-budget", `${tickBudget.toFixed(2)} ms`);
    setText("#kpi-tick-val", `${updaterate} Hz`);
    setText("#kpi-interp-sub", `BUF ×${ratio} · ${interpMs > 16 ? "SAFE" : "LOW"}`);
    setText("#kpi-rate-sub", `rate ${Math.round(rate)}`);

    if (fpsMax <= 0) {
      setText("#kpi-fps-val", "UNCAP");
      setText("#kpi-frametime-val", "max hardware");
      setText("#fps-frametime-lbl", "UNCAPPED · fps_max 0");
      const fill = $("#fps-meter-fill");
      const needle = $("#fps-meter-needle");
      if (fill) fill.style.width = "100%";
      if (needle) needle.style.left = "99%";
    } else {
      const clampedFps = Math.max(30, fpsMax);
      const ft = 1000 / clampedFps;
      const pct = Math.max(2, Math.min(99, (clampedFps / 500) * 100));
      setText("#kpi-fps-val", `${clampedFps} FPS`);
      setText("#kpi-frametime-val", `${ft.toFixed(2)} ms / frame`);
      setText("#fps-frametime-lbl", `${ft.toFixed(2)} ms · ${clampedFps} FPS`);
      const fill = $("#fps-meter-fill");
      const needle = $("#fps-meter-needle");
      if (fill) fill.style.width = `${pct.toFixed(1)}%`;
      if (needle) needle.style.left = `${pct.toFixed(1)}%`;
    }

    $("#btn-tick-128")?.classList.toggle("active", updaterate >= 100);
    $("#btn-tick-64")?.classList.toggle("active", updaterate < 100);
  }

  let netJitterSim = false;
  let audioSrcAngleDeg = 35; // 0 = front, +90 = right, 180 = rear, -90 = left
  let audioRadarPhase = 0;
  let audioPingFlash = 0;

  function startOscilloscopeLoop() {
    const netCanvas = $("#net-osc-canvas");
    const radarCanvas = $("#audio-radar-canvas");
    if (!netCanvas && !radarCanvas) return;

    const btnJitter = $("#btn-net-jitter");
    if (btnJitter) {
      btnJitter.addEventListener("click", () => {
        netJitterSim = !netJitterSim;
        btnJitter.classList.toggle("active", netJitterSim);
        const pill = $("#net-jitter-state");
        if (pill) {
          pill.textContent = netJitterSim ? "JITTER ±6ms" : "STABLE";
          pill.classList.toggle("active", netJitterSim);
        }
      });
    }

    if (radarCanvas) {
      const setAngleFromEvent = (e) => {
        const rect = radarCanvas.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
        audioSrcAngleDeg = Math.round(deg);
        updateAudioPolarUI();
      };
      let dragging = false;
      radarCanvas.addEventListener("pointerdown", (e) => {
        dragging = true;
        radarCanvas.setPointerCapture(e.pointerId);
        setAngleFromEvent(e);
      });
      radarCanvas.addEventListener("pointermove", (e) => { if (dragging) setAngleFromEvent(e); });
      radarCanvas.addEventListener("pointerup", () => { dragging = false; });
      radarCanvas.addEventListener("pointercancel", () => { dragging = false; });
    }

    const btnPing = $("#btn-audio-ping");
    let sharedAudioCtx = null;
    let ak47Buffer = null;
    let ak47Loading = null;

    const ensureAk47Buffer = async (ac) => {
      if (ak47Buffer) return ak47Buffer;
      if (!ak47Loading) {
        ak47Loading = fetch("/assets/audio/ak47_shot.wav")
          .then((r) => r.arrayBuffer())
          .then((buf) => ac.decodeAudioData(buf))
          .then((decoded) => {
            ak47Buffer = decoded;
            return decoded;
          })
          .catch(() => null);
      }
      return ak47Loading;
    };

    $$("[data-audio-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ap = btn.dataset.audioPreset;
        if (ap === "esports") {
          Object.assign(state.cvars, {
            volume: "0.55", voice_scale: "0.35", snd_mixahead: "0.025",
            snd_tensecondwarning_volume: "0.15", snd_mvp_volume: "0.05", snd_menumusic_volume: "0.0",
          });
        } else if (ap === "clutch") {
          Object.assign(state.cvars, {
            volume: "0.70", voice_scale: "0.20", snd_mixahead: "0.025",
            snd_tensecondwarning_volume: "0.20", snd_mvp_volume: "0.0", snd_menumusic_volume: "0.0",
          });
        } else if (ap === "stream") {
          Object.assign(state.cvars, {
            volume: "0.30", voice_scale: "0.25", snd_mixahead: "0.05",
            snd_tensecondwarning_volume: "0.08", snd_mvp_volume: "0.0", snd_menumusic_volume: "0.0",
          });
        }
        renderAllControls();
        updateAudioPolarUI();
        scheduleSerialize();
        if (state.netconConnected && state.netconAutoPush) pushAllToNetcon();
      });
    });
    if (btnPing) {
      btnPing.addEventListener("click", async () => {
        audioPingFlash = 1.0;
        const vu = $("#audio-vu-bars");
        if (vu) {
          vu.classList.add("pulsing");
          setTimeout(() => vu.classList.remove("pulsing"), 780);
        }
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
            sharedAudioCtx = new AC();
          }
          const ac = sharedAudioCtx;
          if (ac.state === "suspended") await ac.resume();
          const buf = await ensureAk47Buffer(ac);
          if (!buf) return;

          const src = ac.createBufferSource();
          src.buffer = buf;

          const filter = ac.createBiquadFilter();
          filter.type = "lowpass";
          const vol = Math.max(0.05, Math.min(1.0, parseFloat(getCvarValue("volume") || "0.55")));
          const rad = (audioSrcAngleDeg * Math.PI) / 180;
          const exp = Math.max(0.8, Math.min(2.5, parseFloat(getCvarValue("snd_headphone_pan_exponent") || "2")));
          const rawPan = Math.sin(rad);
          const shapedPan = Math.sign(rawPan) * Math.pow(Math.abs(rawPan), 1 / exp);
          const isRear = Math.cos(rad) < 0;
          filter.frequency.value = isRear ? 2600 : 18500;

          const gain = ac.createGain();
          gain.gain.value = 0.52 * vol * (isRear ? 0.78 : 1.0);

          const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
          src.connect(filter);
          filter.connect(gain);
          if (pan) {
            pan.pan.value = Math.max(-1, Math.min(1, shapedPan));
            gain.connect(pan);
            pan.connect(ac.destination);
          } else {
            gain.connect(ac.destination);
          }
          src.start();
        } catch { /* audio blocked or unsupported */ }
      });
    }

    const drawNetOsc = (now) => {
      if (!netCanvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.max(240, netCanvas.clientWidth || 560);
      const ch = Math.max(96, netCanvas.clientHeight || 132);
      if (netCanvas.width !== Math.round(cw * dpr) || netCanvas.height !== Math.round(ch * dpr)) {
        netCanvas.width = Math.round(cw * dpr);
        netCanvas.height = Math.round(ch * dpr);
      }
      const ctx = netCanvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const updaterate = parseInt(getCvarValue("cl_updaterate") || "128", 10);
      const ratio = Math.max(1, parseInt(getCvarValue("cl_interp_ratio") || "1", 10));
      const speed = updaterate >= 128 ? 0.009 : 0.0046;
      oscPhase = (oscPhase + speed) % 1;

      ctx.fillStyle = "#080A0D";
      ctx.fillRect(0, 0, cw, ch);

      // Subtle millimeter oscilloscope grid
      ctx.strokeStyle = "rgba(255,255,255,0.045)";
      ctx.lineWidth = 1;
      for (let x = 24; x < cw; x += 36) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke();
      }
      for (let y = 20; y < ch; y += 28) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke();
      }

      const bufW = ratio === 1 ? 66 : (ratio === 2 ? 114 : 146);
      const streamW = cw - bufW - 14;

      // Lane labels
      ctx.font = "600 9px Consolas, monospace";
      ctx.fillStyle = "rgba(44,229,155,0.72)";
      ctx.fillText(`SRV ${updaterate}Hz`, 8, 13);
      ctx.fillStyle = "rgba(76,163,255,0.72)";
      ctx.fillText("CLI INTERP", 8, 76);

      // Top lane: Server Snapshot pulses with trails + optional jitter/loss
      const pktCount = updaterate >= 128 ? 14 : 7;
      for (let i = 0; i < pktCount; i++) {
        const jOff = netJitterSim ? Math.sin(i * 4.3 + now * 0.008) * 10 : 0;
        const dropped = netJitterSim && ((i + Math.floor(now / 650)) % 7 === 0);
        const rawX = (((i / pktCount) + oscPhase) % 1) * streamW + jOff;
        if (rawX < 4 || rawX > streamW) continue;
        const baseY = 54;
        const pktH = dropped ? 10 : (22 + Math.sin(i * 1.7 + now * 0.003) * 4);

        const grad = ctx.createLinearGradient(rawX - 18, 0, rawX, 0);
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(1, dropped ? "rgba(255,77,94,0.45)" : (updaterate >= 128 ? "rgba(44,229,155,0.4)" : "rgba(76,163,255,0.4)"));
        ctx.fillStyle = grad;
        ctx.fillRect(Math.max(0, rawX - 18), baseY - pktH, Math.min(18, rawX), pktH);

        ctx.fillStyle = dropped ? "#FF4D5E" : (updaterate >= 128 ? "#2CE59B" : "#4CA3FF");
        ctx.fillRect(rawX - 2, baseY - pktH, 3, pktH);
      }

      // Bottom lane: Smooth client interpolation waveform
      ctx.beginPath();
      ctx.strokeStyle = netJitterSim && ratio === 1 ? "#FF8C2A" : "#4CA3FF";
      ctx.lineWidth = 1.8;
      const midY = 101;
      for (let x = 0; x <= streamW; x += 4) {
        const t = (x / streamW) * Math.PI * (updaterate >= 128 ? 8 : 4) - oscPhase * Math.PI * 10;
        const wobble = netJitterSim ? (ratio === 1 ? Math.sin(t * 2.9 + now * 0.015) * 9 : Math.sin(t * 1.3) * 3) : 0;
        const y = midY + Math.sin(t) * 14 + wobble;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Interpolation buffer chamber (right)
      const bx = cw - bufW - 6;
      const col = ratio === 1 ? "#4CA3FF" : "#FF8C2A";
      const bg = ratio === 1 ? "rgba(76,163,255,0.14)" : "rgba(255,140,42,0.16)";
      ctx.fillStyle = bg;
      ctx.fillRect(bx, 12, bufW, ch - 24);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(bx, 12, bufW, ch - 24);

      const fillPct = Math.min(1, 0.35 + (ratio / 3) * 0.45 + (netJitterSim ? Math.sin(now * 0.01) * 0.14 : Math.sin(now * 0.002) * 0.04));
      const fh = (ch - 28) * fillPct;
      ctx.fillStyle = ratio === 1 ? "rgba(76,163,255,0.28)" : "rgba(255,140,42,0.32)";
      ctx.fillRect(bx + 2, ch - 14 - fh, bufW - 4, fh);

      ctx.fillStyle = "#EDF0F3";
      ctx.font = "700 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`BUF ×${ratio}`, bx + bufW / 2, ch / 2 - 2);
      ctx.fillStyle = "#9AA2AD";
      ctx.font = "500 9.5px Consolas, monospace";
      ctx.fillText(`${((ratio / updaterate) * 1000).toFixed(1)} ms`, bx + bufW / 2, ch / 2 + 12);
      ctx.textAlign = "left";
    };

    const drawAudioRadar = (now) => {
      if (!radarCanvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.max(180, radarCanvas.clientWidth || 250);
      const ch = Math.max(180, radarCanvas.clientHeight || 210);
      if (radarCanvas.width !== Math.round(cw * dpr) || radarCanvas.height !== Math.round(ch * dpr)) {
        radarCanvas.width = Math.round(cw * dpr);
        radarCanvas.height = Math.round(ch * dpr);
      }
      const ctx = radarCanvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#080A0D";
      ctx.fillRect(0, 0, cw, ch);

      const cx = cw / 2;
      const cy = ch / 2;
      const maxR = Math.min(cw, ch) * 0.41;
      const frontDeg = parseFloat(getCvarValue("snd_front_headphone_position")) || 45;
      const rearDeg = parseFloat(getCvarValue("snd_rear_headphone_position")) || 90;

      // Sonar expanding ring
      audioRadarPhase = (audioRadarPhase + 0.008) % 1;
      ctx.strokeStyle = `rgba(44, 229, 155, ${(1 - audioRadarPhase) * 0.22})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, audioRadarPhase * maxR, 0, Math.PI * 2);
      ctx.stroke();

      // Range rings & crosshairs
      [0.45, 0.72, 1.0].forEach((f, idx) => {
        ctx.strokeStyle = idx === 2 ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.065)";
        ctx.setLineDash(idx === 1 ? [3, 3] : []);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.beginPath();
      ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy);
      ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR);
      ctx.stroke();

      // Front sector
      const aF1 = ((-90 - frontDeg) * Math.PI) / 180;
      const aF2 = ((-90 + frontDeg) * Math.PI) / 180;
      ctx.fillStyle = "rgba(44,229,155,0.18)";
      ctx.strokeStyle = "rgba(44,229,155,0.75)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR * 0.96, aF1, aF2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Rear sector
      const rearHalf = Math.max(12, Math.min(110, 180 - rearDeg));
      const aR1 = ((90 - rearHalf) * Math.PI) / 180;
      const aR2 = ((90 + rearHalf) * Math.PI) / 180;
      ctx.fillStyle = "rgba(76,163,255,0.15)";
      ctx.strokeStyle = "rgba(76,163,255,0.7)";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR * 0.86, aR1, aR2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Head silhouette + L/R earcups
      ctx.fillStyle = "#1D222B";
      ctx.strokeStyle = "#9AA2AD";
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2CE59B";
      ctx.beginPath(); ctx.moveTo(cx, cy - 15); ctx.lineTo(cx - 4, cy - 9); ctx.lineTo(cx + 4, cy - 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#4CA3FF";
      ctx.fillRect(cx - 13, cy - 4, 3, 8);
      ctx.fillRect(cx + 10, cy - 4, 3, 8);

      // Interactive sound-source beacon
      const sRad = ((audioSrcAngleDeg - 90) * Math.PI) / 180;
      const bx = cx + Math.cos(sRad) * (maxR * 0.8);
      const by = cy + Math.sin(sRad) * (maxR * 0.8);
      if (audioPingFlash > 0.02) {
        ctx.strokeStyle = `rgba(255,140,42,${audioPingFlash})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, 6 + (1 - audioPingFlash) * 28, 0, Math.PI * 2);
        ctx.stroke();
        audioPingFlash = Math.max(0, audioPingFlash - 0.032);
      }
      ctx.strokeStyle = "rgba(255,140,42,0.55)";
      ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(bx, by); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#FF8C2A";
      ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Compass labels
      ctx.fillStyle = "#9AA2AD";
      ctx.font = "600 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("FRONT 0°", cx, cy - maxR - 7);
      ctx.fillText("REAR 180°", cx, cy + maxR + 13);
      ctx.textAlign = "right";
      ctx.fillText("L", cx - maxR - 6, cy + 3);
      ctx.textAlign = "left";
      ctx.fillText("R", cx + maxR + 6, cy + 3);
      void now;
    };

    const tick = (now) => {
      if (state.activeTab === "engine") {
        drawNetOsc(now);
        drawAudioRadar(now);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function updateAudioPolarUI() {
    const mix = parseFloat(getCvarValue("snd_mixahead")) || 0.025;
    const front = parseFloat(getCvarValue("snd_front_headphone_position")) || 45;
    const rear = parseFloat(getCvarValue("snd_rear_headphone_position")) || 90;
    const exp = Math.max(0.8, Math.min(2.5, parseFloat(getCvarValue("snd_headphone_pan_exponent") || "2")));

    const rad = (audioSrcAngleDeg * Math.PI) / 180;
    const rawPan = Math.sin(rad);
    const shaped = Math.sign(rawPan) * Math.pow(Math.abs(rawPan), 1 / exp);
    const rPct = Math.round(((shaped + 1) / 2) * 100);
    const lPct = 100 - rPct;

    const setText = (sel, txt) => { const el = $(sel); if (el) el.textContent = txt; };
    setText("#audio-buffer-ms", `${(mix * 1000).toFixed(1)} ms`);
    setText("#kpi-audio-sub", `${front.toFixed(0)}° / ${rear.toFixed(0)}°`);
    setText("#audio-front-deg", `${front.toFixed(0)}°`);
    setText("#audio-rear-deg", `${rear.toFixed(0)}°`);
    setText("#audio-src-angle", `${audioSrcAngleDeg > 0 ? "+" : ""}${audioSrcAngleDeg}°`);
    setText("#audio-pan-readout", `L ${lPct}% · R ${rPct}%`);
  }

  function updateSliderVisual(rangeEl, color) {
    const min = parseFloat(rangeEl.min) || 0;
    const max = parseFloat(rangeEl.max) || 100;
    const val = parseFloat(rangeEl.value) || 0;
    const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
    rangeEl.style.setProperty("--pct", `${pct.toFixed(1)}%`);
    if (color) rangeEl.style.setProperty("--slider-col", color);
  }

  // FLAT ARCHITECTURAL PROPERTY TABLE (ZERO CARDS!)
  function renderSectionControls(sectionId, containerSel) {
    const container = $(containerSel);
    if (!container) return;
    container.innerHTML = "";

    const items = state.catalog.filter(
      (c) => c.section === sectionId && (state.mode === "pro" || !c.pro_only)
    );
    const iconSvg = SECTION_ICONS[sectionId] || "";
    const accent = SECTION_COLORS[sectionId] || "#FF8C2A";

    for (const item of items) {
      const val = getCvarValue(item.name);
      const isModified = state.cvars[item.name] !== undefined && String(state.cvars[item.name]) !== String(item.default);

      const row = document.createElement("div");
      row.className = `prop-row${isModified ? " modified" : ""}`;
      row.dataset.cvar = item.name;

      const labelText = state.lang === "ru" ? item.label_ru : item.label_en;
      const descText = state.lang === "ru" ? item.desc_ru : item.desc_en;

      const main = document.createElement("div");
      main.className = "prop-main";

      const left = document.createElement("div");
      left.className = "prop-name-wrap";
      left.innerHTML = `${iconSvg}<div style="min-width:0"><div class="prop-label">${labelText}</div><div class="prop-cvar">${item.name}</div></div>`;
      main.appendChild(left);

      const right = document.createElement("div");
      right.className = "prop-right";

      if (isModified) {
        const rst = document.createElement("button");
        rst.type = "button";
        rst.className = "prop-reset";
        rst.title = `Reset (${item.default})`;
        rst.textContent = "↺";
        rst.addEventListener("click", () => {
          setCvarValue(item.name, item.default);
          renderSectionControls(sectionId, containerSel);
        });
        right.appendChild(rst);
      }

      if (item.type === "bool") {
        const isOn = val === "1" || val === "true";
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = `tactile-toggle${isOn ? " on" : ""}`;
        toggle.addEventListener("click", () => {
          const next = toggle.classList.contains("on") ? "0" : "1";
          toggle.classList.toggle("on", next === "1");
          setCvarValue(item.name, next);
          row.classList.toggle("modified", next !== String(item.default));
        });
        right.appendChild(toggle);
        main.appendChild(right);
        row.appendChild(main);
      } else if (item.type === "enum") {
        const select = document.createElement("select");
        select.className = "prop-select";
        for (const opt of item.options) {
          const o = document.createElement("option");
          o.value = opt.value;
          o.textContent = state.lang === "ru" ? opt.label_ru : opt.label_en;
          if (String(val) === String(opt.value)) o.selected = true;
          select.appendChild(o);
        }
        select.addEventListener("change", () => {
          setCvarValue(item.name, select.value);
          row.classList.toggle("modified", select.value !== String(item.default));
        });
        right.appendChild(select);
        main.appendChild(right);
        row.appendChild(main);
      } else {
        const num = document.createElement("input");
        num.type = "number";
        num.className = "prop-num";
        num.min = item.min;
        num.max = item.max;
        num.step = item.step;
        num.value = val;

        const range = document.createElement("input");
        range.type = "range";
        range.className = "live-slider";
        range.min = item.min;
        range.max = item.max;
        range.step = item.step;
        range.value = val;
        updateSliderVisual(range, accent);

        range.addEventListener("input", () => {
          num.value = range.value;
          updateSliderVisual(range, accent);
          setCvarValue(item.name, range.value);
          row.classList.toggle("modified", String(range.value) !== String(item.default));
        });
        const syncFromNum = () => {
          const parsed = parseFloat(num.value);
          if (Number.isNaN(parsed)) return;
          range.value = num.value;
          updateSliderVisual(range, accent);
          setCvarValue(item.name, num.value);
          row.classList.toggle("modified", String(num.value) !== String(item.default));
        };
        num.addEventListener("input", syncFromNum);
        num.addEventListener("change", syncFromNum);

        right.appendChild(num);
        main.appendChild(right);
        row.appendChild(main);
        row.appendChild(range);
      }

      const hint = document.createElement("div");
      hint.className = "prop-hint";
      hint.textContent = descText;
      row.appendChild(hint);

      container.appendChild(row);
    }
  }

  function renderColorSwatches() {
    const chSwatches = [
      { idx: "1", name: "Green", hex: "#32FA32" },
      { idx: "4", name: "Cyan", hex: "#32FAFA" },
      { idx: "2", name: "Yellow", hex: "#FAFA32" },
      { idx: "0", name: "Red", hex: "#FF3232" },
      { idx: "3", name: "Blue", hex: "#3C6EFF" },
      { idx: "5", name: "White", hex: "#FFFFFF", rgb: [255, 255, 255] },
      { idx: "5", name: "Mint", hex: "#2CE59B", rgb: [44, 229, 155] },
      { idx: "5", name: "Amber", hex: "#FF8C2A", rgb: [255, 140, 42] },
    ];
    const box = $("#ch-color-swatches");
    box.innerHTML = "";
    const curCol = String(getCvarValue("cl_crosshaircolor"));
    for (const sw of chSwatches) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isMatch =
        sw.idx === curCol &&
        (!sw.rgb ||
          (String(getCvarValue("cl_crosshaircolor_r")) === String(sw.rgb[0]) &&
           String(getCvarValue("cl_crosshaircolor_g")) === String(sw.rgb[1]) &&
           String(getCvarValue("cl_crosshaircolor_b")) === String(sw.rgb[2])));
      btn.className = `swatch-btn${isMatch ? " active" : ""}`;
      btn.innerHTML = `<span class="swatch-box" style="background:${sw.hex}"></span><span>${sw.name}</span>`;
      btn.addEventListener("click", () => {
        setCvarValue("cl_crosshaircolor", sw.idx, true);
        if (sw.rgb) {
          setCvarValue("cl_crosshaircolor_r", sw.rgb[0], true);
          setCvarValue("cl_crosshaircolor_g", sw.rgb[1], true);
          setCvarValue("cl_crosshaircolor_b", sw.rgb[2], true);
        }
        renderColorSwatches();
        renderSectionControls("crosshair", "#crosshair-controls");
        scheduleSerialize();
      });
      box.appendChild(btn);
    }

    const hudBox = $("#hud-swatches");
    hudBox.innerHTML = "";
    const curHud = String(getCvarValue("cl_hud_color"));
    Object.entries(window.CALIBRE_HUD_PALETTE).forEach(([idx, hex]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `swatch-btn${curHud === idx ? " active" : ""}`;
      btn.innerHTML = `<span class="swatch-box" style="background:${hex}"></span><span>#${idx}</span>`;
      btn.addEventListener("click", () => {
        setCvarValue("cl_hud_color", idx);
        renderColorSwatches();
        renderSectionControls("hud", "#hud-controls");
      });
      hudBox.appendChild(btn);
    });
  }

  function renderAllControls() {
    renderSectionControls("aim", "#aim-controls");
    renderSectionControls("crosshair", "#crosshair-controls");
    renderSectionControls("viewmodel", "#viewmodel-controls");
    renderSectionControls("hud", "#hud-controls");
    renderSectionControls("netcode", "#netcode-controls");
    renderSectionControls("audio", "#audio-controls");
    renderSectionControls("engine", "#engine-controls");
    renderColorSwatches();
    updateBallisticsUI();
    updateNetTelemetryUI();
    updateAudioPolarUI();
    updateCrosshairBadge();
    syncShareCodeField();
    if (viewfinder) viewfinder.setState(buildEffectiveCvars());
    if (vmStage) vmStage.setState(buildEffectiveCvars());
  }

  const VALVE_DEFAULT_BINDS = {
    w: "+forward", s: "+back", a: "+moveleft", d: "+moveright",
    SPACE: "+jump", CTRL: "+duck", SHIFT: "+speed",
    r: "+reload", e: "+use", g: "drop", q: "lastinv", b: "buymenu",
    TAB: "+showscores", MOUSE1: "+attack", MOUSE2: "+attack2",
    "1": "slot1", "2": "slot2", "3": "slot3", "5": "slot5",
  };

  // KEYMATRIX
  function renderKeyboardMatrix() {
    const stage = $("#keyboard-stage");
    const KM = window.CalibreKeyMatrix;
    stage.innerHTML = "";

    const deck = document.createElement("div");
    deck.className = "kb-deck";

    const makeKeyBtn = (kDef, extraClass = "") => {
      const explicitCmd = state.binds[kDef.id];
      const cmd = explicitCmd || VALVE_DEFAULT_BINDS[kDef.id] || "";
      const isDefault = !explicitCmd && Boolean(VALVE_DEFAULT_BINDS[kDef.id]);
      const cat = cmd ? KM.classifyCommand(cmd) : "";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `keycap ${cat} ${isDefault ? "is-default" : ""} ${extraClass} ${state.selectedKey === kDef.id ? "selected" : ""}`;
      if (kDef.w) {
        btn.style.width = `${kDef.w}px`;
        btn.style.flex = `0 0 ${kDef.w}px`;
      }
      btn.title = explicitCmd ? `${kDef.id}: ${explicitCmd}` : (isDefault ? `${kDef.id} (Valve default: ${cmd})` : `${kDef.id} (unbound)`);
      btn.innerHTML = `<span class="k-led"></span><span class="k-top">${kDef.lbl}</span><span class="k-cmd">${cmd || "—"}</span>`;
      btn.addEventListener("click", () => selectKey(kDef.id));
      return btn;
    };

    const mainBlock = document.createElement("div");
    mainBlock.className = "kb-block";
    for (const row of KM.MAIN_ROWS) {
      const rEl = document.createElement("div");
      rEl.className = "kb-row";
      for (const k of row) rEl.appendChild(makeKeyBtn(k));
      mainBlock.appendChild(rEl);
    }
    deck.appendChild(mainBlock);

    const numBlock = document.createElement("div");
    numBlock.className = "kb-block";
    for (const row of KM.NUMPAD_ROWS) {
      const rEl = document.createElement("div");
      rEl.className = "kb-row";
      for (const k of row) rEl.appendChild(makeKeyBtn(k));
      numBlock.appendChild(rEl);
    }
    deck.appendChild(numBlock);

    const mouse = document.createElement("div");
    mouse.className = "mouse-unit";
    const rowTop = document.createElement("div");
    rowTop.className = "mouse-btn-row";
    rowTop.appendChild(makeKeyBtn({ id: "MOUSE1", lbl: "M1" }, "mouse-key"));
    rowTop.appendChild(makeKeyBtn({ id: "MOUSE2", lbl: "M2" }, "mouse-key"));
    mouse.appendChild(rowTop);
    mouse.appendChild(makeKeyBtn({ id: "MWHEELUP", lbl: "SCRL ▲" }, "mouse-key"));
    mouse.appendChild(makeKeyBtn({ id: "MOUSE3", lbl: "M3" }, "mouse-key"));
    mouse.appendChild(makeKeyBtn({ id: "MWHEELDOWN", lbl: "SCRL ▼" }, "mouse-key"));
    const sideRow = document.createElement("div");
    sideRow.className = "mouse-btn-row";
    sideRow.appendChild(makeKeyBtn({ id: "MOUSE4", lbl: "M4" }, "mouse-key"));
    sideRow.appendChild(makeKeyBtn({ id: "MOUSE5", lbl: "M5" }, "mouse-key"));
    mouse.appendChild(sideRow);
    deck.appendChild(mouse);

    stage.appendChild(deck);
    updateKeyInspector();
  }

  function selectKey(keyId) {
    state.selectedKey = keyId;
    renderKeyboardMatrix();
  }

  function updateKeyInspector() {
    $("#selected-key-badge").textContent = state.selectedKey;
    $("#bind-cmd-input").value = state.binds[state.selectedKey] || "";
  }

  function renderBuyAndQuickBinds() {
    const KM = window.CalibreKeyMatrix;
    const quick = $("#quick-bind-chips");
    quick.innerHTML = "";
    for (const qb of KM.QUICK_BINDS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tiny-pill";
      btn.textContent = qb.label;
      btn.addEventListener("click", () => {
        state.binds[state.selectedKey] = qb.cmd;
        renderKeyboardMatrix();
        scheduleSerialize();
      });
      quick.appendChild(btn);
    }

    const grid = $("#buy-grid");
    grid.innerHTML = "";
    for (const item of KM.BUY_ITEMS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "buy-item";
      btn.textContent = `+ ${item.label}`;
      btn.addEventListener("click", () => {
        const cur = (state.binds[state.selectedKey] || "").trim();
        const next = cur ? `${cur.replace(/;+$/, "")}; ${item.cmd}` : item.cmd;
        state.binds[state.selectedKey] = next;
        renderKeyboardMatrix();
        scheduleSerialize();
      });
      grid.appendChild(btn);
    }
  }

  function renderMacrosAndAliases() {
    const KM = window.CalibreKeyMatrix;
    const list = $("#macros-list");
    list.innerHTML = "";

    for (const macro of KM.PRO_MACROS) {
      const aliasNames = Object.keys(macro.aliases);
      const isEnabled = aliasNames.every((a) => state.aliases[a] !== undefined);
      const boundEntry = Object.entries(state.binds).find(([, cmd]) => cmd === macro.bindCmd);
      const assignedKey = boundEntry ? boundEntry[0] : macro.defaultKey;

      const row = document.createElement("div");
      row.className = "macro-row";
      row.innerHTML = `
        <div class="macro-info">
          <strong>${state.lang === "ru" ? macro.title_ru : macro.title_en}</strong>
          <span>${state.lang === "ru" ? macro.desc_ru : macro.desc_en}</span>
        </div>
        <div class="macro-actions">
          <input class="macro-key-pick" type="text" value="${assignedKey}" />
          <button type="button" class="tactile-toggle${isEnabled ? " on" : ""}"></button>
        </div>
      `;
      const keyInput = row.querySelector(".macro-key-pick");
      const toggle = row.querySelector(".tactile-toggle");

      toggle.addEventListener("click", () => {
        const turnOn = !toggle.classList.contains("on");
        const normKey = window.CalibreKeyMatrix.normalizeSourceKey;
        const targetKey = normKey(keyInput.value.trim() || macro.defaultKey);
        if (turnOn) {
          Object.assign(state.aliases, macro.aliases);
          state.binds[targetKey] = macro.bindCmd;
        } else {
          for (const a of aliasNames) delete state.aliases[a];
          for (const [k, v] of Object.entries(state.binds)) {
            if (v === macro.bindCmd) delete state.binds[k];
          }
        }
        renderMacrosAndAliases();
        renderKeyboardMatrix();
        scheduleSerialize();
      });

      keyInput.addEventListener("change", () => {
        if (!toggle.classList.contains("on")) return;
        const nextKey = window.CalibreKeyMatrix.normalizeSourceKey(keyInput.value.trim());
        if (!nextKey) return;
        for (const [k, v] of Object.entries(state.binds)) {
          if (v === macro.bindCmd) delete state.binds[k];
        }
        state.binds[nextKey] = macro.bindCmd;
        renderKeyboardMatrix();
        scheduleSerialize();
      });

      list.appendChild(row);
    }

    const aliasBox = $("#aliases-table");
    aliasBox.innerHTML = "";
    const entries = Object.entries(state.aliases);
    if (!entries.length) {
      aliasBox.innerHTML = `<div class="muted-small">—</div>`;
      return;
    }
    for (const [name, cmd] of entries) {
      const row = document.createElement("div");
      row.className = "alias-row";
      row.innerHTML = `<code>${name}</code><span>${cmd}</span><button class="flat-btn danger" type="button">✕</button>`;
      row.querySelector("button").addEventListener("click", () => {
        delete state.aliases[name];
        renderMacrosAndAliases();
        scheduleSerialize();
      });
      aliasBox.appendChild(row);
    }
  }

  function renderLaunchFlags() {
    const box = $("#launch-flags");
    box.innerHTML = "";
    for (const fl of state.launchFlags) {
      const active = state.selectedLaunchFlags.has(fl.flag);
      const item = document.createElement("div");
      item.className = `flag-item${active ? " active" : ""}${fl.warning ? " warn" : ""}`;
      item.innerHTML = `
        <div>
          <code>${fl.flag}</code><br/>
          <small>${state.lang === "ru" ? fl.desc_ru : fl.desc_en}</small>
        </div>
        <button type="button" class="tactile-toggle${active ? " on" : ""}"></button>
      `;
      item.addEventListener("click", () => {
        if (state.selectedLaunchFlags.has(fl.flag)) state.selectedLaunchFlags.delete(fl.flag);
        else state.selectedLaunchFlags.add(fl.flag);
        renderLaunchFlags();
      });
      box.appendChild(item);
    }
    $("#launch-output").textContent = Array.from(state.selectedLaunchFlags).join(" ");
  }

  function renderProMiniReticleSvg(cvars) {
    const cMap = { 0: "#FF3232", 1: "#32FA32", 2: "#FAFA32", 3: "#3C6EFF", 4: "#32FAFA" };
    const idx = parseInt(cvars.cl_crosshaircolor ?? "1", 10);
    const col = idx === 5
      ? `rgb(${cvars.cl_crosshaircolor_r ?? 255},${cvars.cl_crosshaircolor_g ?? 255},${cvars.cl_crosshaircolor_b ?? 255})`
      : (cMap[idx] || "#32FA32");
    const size = Math.max(4.5, Math.min(11, parseFloat(cvars.cl_crosshairsize ?? "2") * 4.8));
    const thick = Math.max(2.0, Math.min(4.0, parseFloat(cvars.cl_crosshairthickness ?? "0.5") * 2.8));
    const gap = Math.max(2.5, Math.min(7, 5 + parseFloat(cvars.cl_crosshairgap ?? "-2") * 0.7));
    const cx = 22, cy = 22;
    return `
      <svg class="pro-mini-reticle" viewBox="0 0 44 44">
        <rect x="${cx - gap - size}" y="${cy - thick/2}" width="${size}" height="${thick}" fill="${col}"/>
        <rect x="${cx + gap}" y="${cy - thick/2}" width="${size}" height="${thick}" fill="${col}"/>
        <rect x="${cx - thick/2}" y="${cy - gap - size}" width="${thick}" height="${size}" fill="${col}"/>
        <rect x="${cx - thick/2}" y="${cy + gap}" width="${thick}" height="${size}" fill="${col}"/>
      </svg>
    `;
  }

  function applyMergedProfile(profile) {
    const scope = state.mergeScope;
    const incoming = profile.cvars || {};
    for (const [k, v] of Object.entries(incoming)) {
      const sec = state.catalogByName[k]?.section;
      if (scope === "crosshair" && sec !== "crosshair") continue;
      if (scope === "crosshair_vm" && sec !== "crosshair" && sec !== "viewmodel") continue;
      state.cvars[k] = String(v);
    }
    if (scope === "all") {
      if (profile.aliases) Object.assign(state.aliases, profile.aliases);
      if (profile.binds) Object.assign(state.binds, profile.binds);
      if (profile.custom_lines) {
        for (const ln of profile.custom_lines) {
          if (!state.customLines.includes(ln)) state.customLines.push(ln);
        }
      }
    }
    if (profile.dpi) {
      state.mouseDpi = profile.dpi;
      $("#mouse-dpi").value = profile.dpi;
    }
    if (scope === "all" && profile.aspect && vmStage) {
      vmStage.setAspect(profile.aspect);
      $$("#vm-aspect-switcher .v-pill").forEach((b) =>
        b.classList.toggle("active", b.dataset.aspect === profile.aspect)
      );
      updateVmLiveSpec();
    }
    renderAllControls();
    renderKeyboardMatrix();
    renderMacrosAndAliases();
    scheduleSerialize();
    toast(`${t("applied_profile")}: ${profile.name || profile.name_en}`);
  }

  function renderArchiveCards() {
    const proGrid = $("#pro-grid");
    proGrid.innerHTML = "";
    for (const pro of state.proPresets) {
      const edpi = Math.round(pro.dpi * parseFloat(pro.cvars.sensitivity || "1"));
      const card = document.createElement("div");
      card.className = "pro-card";
      card.style.setProperty("--card-accent", pro.accent);
      card.innerHTML = `
        <div class="pro-card-top">
          <div>
            <h4>${pro.name}</h4>
            <div class="team">${pro.team} · ${edpi} eDPI</div>
          </div>
          ${renderProMiniReticleSvg(pro.cvars)}
        </div>
        <div class="pro-stats-row">
          <span class="stat-badge">${pro.dpi} DPI × ${pro.cvars.sensitivity}</span>
          <span class="stat-badge">${pro.res}</span>
        </div>
        <p>${state.lang === "ru" ? pro.note_ru : pro.note_en}</p>
        <div class="pro-card-foot">
          <button type="button" class="flat-btn sc-copy-pro">${pro.sharecode.slice(0, 16)}…</button>
          <button type="button" class="flat-btn mint apply-pro">${t("apply")}</button>
        </div>
      `;
      card.querySelector(".sc-copy-pro").addEventListener("click", async () => {
        await navigator.clipboard.writeText(pro.sharecode);
        toast(t("copied_ok"));
      });
      card.querySelector(".apply-pro").addEventListener("click", () => applyMergedProfile(pro));
      proGrid.appendChild(card);
    }

    const recGrid = $("#recipes-grid");
    recGrid.innerHTML = "";
    for (const rec of state.recipes) {
      const card = document.createElement("div");
      card.className = "pro-card";
      card.style.setProperty("--card-accent", rec.accent);
      card.innerHTML = `
        <div class="pro-card-top">
          <h4>${state.lang === "ru" ? rec.name_ru : rec.name_en}</h4>
          <span class="sc-tag">${rec.tag}</span>
        </div>
        <p>${state.lang === "ru" ? rec.desc_ru : rec.desc_en}</p>
        <div class="pro-card-foot">
          <span class="muted-small">${Object.keys(rec.cvars).length} cvars</span>
          <button type="button" class="flat-btn amber apply-rec">${t("apply")}</button>
        </div>
      `;
      card.querySelector(".apply-rec").addEventListener("click", () => {
        applyMergedProfile({
          name: state.lang === "ru" ? rec.name_ru : rec.name_en,
          cvars: rec.cvars,
          binds: rec.binds,
          aliases: rec.aliases,
          custom_lines: rec.custom_lines,
        });
      });
      recGrid.appendChild(card);
    }

    const qdock = $("#quick-pro-dock");
    if (qdock) {
      qdock.innerHTML = "";
      for (const pro of state.proPresets) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "qpro-chip";
        chip.title = `Apply ${pro.name} crosshair & viewmodel`;
        chip.innerHTML = `${renderProMiniReticleSvg(pro.cvars)}<div><strong>${pro.name}</strong><small>${Math.round(pro.dpi * parseFloat(pro.cvars.sensitivity || "1"))} eDPI</small></div>`;
        chip.addEventListener("click", () => {
          const prevScope = state.mergeScope;
          state.mergeScope = "crosshair";
          applyMergedProfile(pro);
          state.mergeScope = prevScope;
        });
        qdock.appendChild(chip);
      }
    }
  }

  // CODE HIGHLIGHT & DIFF
  function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlightCfg(text) {
    return text.split("\n").map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return "";
      if (trimmed.startsWith("//")) return `<span class="tok-comment">${escapeHtml(line)}</span>`;

      let cmtIdx = -1;
      let inQuotes = false;
      for (let i = 0; i < line.length - 1; i++) {
        if (line[i] === '"') inQuotes = !inQuotes;
        else if (!inQuotes && line[i] === "/" && line[i + 1] === "/") {
          cmtIdx = i;
          break;
        }
      }
      let codePart = line;
      let cmtPart = "";
      if (cmtIdx > 0) {
        codePart = line.slice(0, cmtIdx);
        cmtPart = `<span class="tok-comment">${escapeHtml(line.slice(cmtIdx))}</span>`;
      }

      const m = codePart.match(/^(\s*)(\S+)(\s+)(.+)$/);
      if (!m) {
        if (trimmed.toLowerCase() === "host_writeconfig") {
          return `<span class="tok-hw">${escapeHtml(line)}</span>`;
        }
        return escapeHtml(line);
      }
      const [, indent, head, sp, rest] = m;
      const low = head.toLowerCase();
      let headCls = "tok-cvar";
      if (low === "bind" || low === "bind_osx" || low === "unbind") headCls = "tok-bind";
      else if (low === "alias") headCls = "tok-alias";
      else if (low === "host_writeconfig") headCls = "tok-hw";

      const valCls = headCls === "tok-cvar" ? "tok-val" : "tok-str";
      return `${escapeHtml(indent)}<span class="${headCls}">${escapeHtml(head)}</span>${escapeHtml(sp)}<span class="${valCls}">${escapeHtml(rest)}</span>${cmtPart}`;
    }).join("\n");
  }

  function renderCodeEditor(rawText) {
    state.bufferRawText = rawText;
    const editor = $("#raw-cfg-editor");
    if (document.activeElement !== editor) editor.value = rawText;
    $("#code-highlight").innerHTML = highlightCfg(rawText) + "\n";
    $("#code-lines-count").textContent = `${rawText.split("\n").length} lines`;
    updateDirtyUI();
  }

  function renderDiff(diff) {
    lastDiff = diff || { changed: false, added: 0, removed: 0, lines: [] };
    const total = (diff.added || 0) + (diff.removed || 0);
    $("#diff-badge").textContent = String(total);
    const view = $("#diff-view");
    if (!diff.changed) {
      view.innerHTML = `<div class="muted-small" style="padding:12px">No changes vs file on disk.</div>`;
      return;
    }
    view.innerHTML = (diff.lines || []).map((ln) => {
      let cls = "ctx";
      if (ln.startsWith("+") && !ln.startsWith("+++")) cls = "add";
      else if (ln.startsWith("-") && !ln.startsWith("---")) cls = "del";
      else if (ln.startsWith("@@") || ln.startsWith("---") || ln.startsWith("+++")) cls = "hdr";
      return `<div class="diff-line ${cls}">${escapeHtml(ln)}</div>`;
    }).join("");
  }

  function updateDiagnosticsUI(diags) {
    state.diagnostics = diags || [];
    const pill = $("#btn-diag");
    $("#diag-count").textContent = String(state.diagnostics.length);
    const hasErr = state.diagnostics.some((d) => d.severity === "error");
    const hasWarn = state.diagnostics.some((d) => d.severity === "warn");
    pill.classList.toggle("has-error", hasErr);
    pill.classList.toggle("has-warn", !hasErr && hasWarn);
  }

  function scheduleSerialize() {
    $("#sync-status").textContent = "SYNCING…";
    $("#sync-status").classList.add("editing");
    clearTimeout(serializeTimer);
    serializeTimer = setTimeout(async () => {
      try {
        const res = await api("/api/serialize", {
          state: {
            cvars: state.cvars,
            binds: state.binds,
            aliases: state.aliases,
            custom_lines: state.customLines,
            has_host_writeconfig: state.ensureHostWriteconfig,
          },
          mode: state.serializeMode,
          original_text: state.diskRawText,
          filename: state.activeFileName,
          ensure_host_writeconfig: state.ensureHostWriteconfig,
        });
        renderCodeEditor(res.raw_text);
        renderDiff(res.diff);
        updateDiagnosticsUI(res.diagnostics);
        $("#sync-status").textContent = "SYNCED";
        $("#sync-status").classList.remove("editing");
      } catch (err) {
        toast(err.message, "error");
      }
    }, 110);
  }

  function applyLoadedFile(filePayload) {
    state.activeFilePath = filePayload.path;
    state.activeFileName = filePayload.name;
    state.isVirtual = Boolean(filePayload.is_virtual);
    state.diskRawText = filePayload.raw_text;
    state.cvars = filePayload.parsed.cvars || {};
    state.initialCrosshairCvars = {};
    for (const [k, v] of Object.entries(state.cvars)) {
      if (k.startsWith("cl_crosshair") || k === "cl_fixedcrosshairgap") {
        state.initialCrosshairCvars[k] = v;
      }
    }
    state.binds = filePayload.parsed.binds || {};
    state.aliases = filePayload.parsed.aliases || {};
    state.customLines = filePayload.parsed.custom_lines || [];
    state.ensureHostWriteconfig = Boolean(filePayload.parsed.has_host_writeconfig ?? true);
    $("#chk-host-writeconfig").checked = state.ensureHostWriteconfig;

    renderCodeEditor(filePayload.raw_text);
    renderDiff({ changed: false, added: 0, removed: 0, lines: [] });
    updateDiagnosticsUI(filePayload.parsed.diagnostics || []);
    renderAllControls();
    renderKeyboardMatrix();
    renderMacrosAndAliases();
  }

  function openModal(id) { $(`#${id}`).classList.remove("hidden"); }
  function closeModal(id) { $(`#${id}`).classList.add("hidden"); }

  function renderSteamDiscoveryModal() {
    const body = $("#steam-discovery-body");
    const env = state.environment;
    if (!env) return;
    body.innerHTML = "";

    const addGroup = (title, pathText, files, allowNewAutoexec = false) => {
      const grp = document.createElement("div");
      grp.className = "steam-group";
      grp.innerHTML = `
        <div class="steam-group-head">
          <div>
            <strong>${escapeHtml(title)}</strong>
            <div class="muted-small">${escapeHtml(pathText)}</div>
          </div>
          ${allowNewAutoexec ? `<button type="button" class="flat-btn mint new-ae">+ autoexec.cfg</button>` : ""}
        </div>
        <div class="steam-files-list"></div>
      `;
      const list = grp.querySelector(".steam-files-list");
      for (const f of files) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "file-chip";
        chip.textContent = f.name;
        chip.addEventListener("click", async () => {
          const opened = await api("/api/open", { path: f.path });
          applyLoadedFile(opened);
          closeModal("modal-files");
          toast(`Loaded ${f.name}`);
        });
        list.appendChild(chip);
      }
      if (!files.length) list.innerHTML = `<span class="muted-small">No .cfg files yet</span>`;
      if (allowNewAutoexec) {
        grp.querySelector(".new-ae").addEventListener("click", () => {
          const sep = pathText.includes("\\") ? "\\" : "/";
          state.activeFilePath = `${pathText.replace(/[\\/]+$/, "")}${sep}autoexec.cfg`;
          state.activeFileName = "autoexec.cfg";
          state.isVirtual = true;
          updateDirtyUI();
          closeModal("modal-files");
          toast("Target set to new autoexec.cfg — press Save (Ctrl+S)");
        });
      }
      body.appendChild(grp);
    };

    for (const acc of env.accounts || []) {
      addGroup(`${acc.persona_name} (SteamID3: ${acc.steam3})`, acc.cfg_dir, acc.files || [], true);
    }
    for (const gd of env.game_cfg_dirs || []) {
      addGroup(`Game Dir: ${gd.label}`, gd.path, gd.files || [], true);
    }
    addGroup("CALIBRE Local Configs", env.local_configs_dir, env.local_files || [], true);
  }

  function applyDiagnosticFix(diag) {
    const code = diag.code;
    if (code === "RAWINPUT_OFF") setCvarValue("m_rawinput", "1", true);
    else if (code === "MOUSE_ACCEL_ON") setCvarValue("m_customaccel", "0", true);
    else if (code === "LOW_RATE") setCvarValue("rate", "786432", true);
    else if (code === "VIEWMODEL_PRESETPOS_LOCKED") setCvarValue("viewmodel_presetpos", "0", true);
    else if (code === "NO_HOST_WRITECONFIG") {
      state.ensureHostWriteconfig = true;
      $("#chk-host-writeconfig").checked = true;
    } else if (code === "WHEEL_SCROLL_WEAPON" && diag.key) {
      state.binds[diag.key] = "+jump";
      renderKeyboardMatrix();
    } else if (code === "MISSING_ALIAS" && diag.key) {
      const cmd = (state.binds[diag.key] || "").toLowerCase();
      if (cmd.includes("jumpthrow")) Object.assign(state.aliases, { "+jumpthrow": "+jump;-attack;-attack2", "-jumpthrow": "-jump" });
      else if (cmd.includes("cjump")) Object.assign(state.aliases, { "+cjump": "+jump; +duck", "-cjump": "-jump; -duck" });
      else if (cmd.includes("knife")) Object.assign(state.aliases, { "+knife": "slot3", "-knife": "lastinv" });
      else delete state.binds[diag.key];
      renderMacrosAndAliases();
      renderKeyboardMatrix();
    }
    renderAllControls();
    scheduleSerialize();
    setTimeout(() => renderDiagnosticsModal(), 180);
    toast(`${t("fixed_ok")}: ${code}`, "info");
  }

  function renderDiagnosticsModal() {
    const body = $("#diag-body");
    if (!body) return;
    body.innerHTML = "";
    if (!state.diagnostics.length) {
      body.innerHTML = `<div class="muted-small">${t("no_issues")}</div>`;
      return;
    }
    const fixableCodes = new Set(["RAWINPUT_OFF", "MOUSE_ACCEL_ON", "LOW_RATE", "NO_HOST_WRITECONFIG", "VIEWMODEL_PRESETPOS_LOCKED", "WHEEL_SCROLL_WEAPON", "MISSING_ALIAS"]);
    for (const d of state.diagnostics) {
      const el = document.createElement("div");
      el.className = `diag-item ${d.severity}`;
      const info = document.createElement("div");
      info.innerHTML = `<strong>${d.severity.toUpperCase()} · ${d.code}</strong><p>${escapeHtml(state.lang === "ru" ? d.message_ru : d.message_en)}</p>`;
      el.appendChild(info);
      if (fixableCodes.has(d.code)) {
        const fixBtn = document.createElement("button");
        fixBtn.type = "button";
        fixBtn.className = "flat-btn mint";
        fixBtn.textContent = t("fix_btn");
        fixBtn.addEventListener("click", () => applyDiagnosticFix(d));
        el.appendChild(fixBtn);
      }
      body.appendChild(el);
    }
  }

  function renderBackupsModal() {
    const body = $("#backups-body");
    body.innerHTML = "";
    if (!state.backups.length) {
      body.innerHTML = `<div class="muted-small">${t("no_backups")}</div>`;
      return;
    }
    for (const b of state.backups) {
      const isVideo = b.kind === "video" || String(b.name || "").toLowerCase().endsWith(".txt");
      const badgeCls = isVideo ? "backup-kind video" : "backup-kind";
      const badgeTxt = isVideo ? "VIDEO.TXT" : "CFG";
      const row = document.createElement("div");
      row.className = "backup-row";
      row.innerHTML = `
        <div>
          <span class="${badgeCls}">${badgeTxt}</span>
          <strong style="font-family:var(--font-mono);font-size:11px">${escapeHtml(b.name)}</strong>
          <div class="muted-small">${b.timestamp_str} · ${b.size} bytes</div>
        </div>
        <button type="button" class="flat-btn amber">${t("restore")}</button>
      `;
      row.querySelector("button").addEventListener("click", async () => {
        const target = isVideo ? state.video.path : state.activeFilePath;
        const res = await api("/api/restore", {
          backup_path: b.path,
          target_path: target,
          create_backup: state.preferences.auto_backup_consent === "granted",
        });
        if (res.kind === "video" || isVideo) {
          state.video.exists = true;
          state.video.raw_text = res.raw_text;
          state.video.original_raw = res.raw_text;
          state.video.values = res.values || state.video.values;
          renderVideoEditor();
        } else {
          applyLoadedFile({
            path: state.activeFilePath,
            name: state.activeFileName,
            is_virtual: false,
            raw_text: res.raw_text,
            parsed: res.parsed,
          });
        }
        state.backups = res.backups || [];
        state.environment = res.environment || state.environment;
        renderBackupsModal();
        closeModal("modal-backups");
        toast(`Restored ${b.name}`);
      });
      body.appendChild(row);
    }
  }

  function renderCmdResults(query) {
    const q = (query || "").trim().toLowerCase();
    const box = $("#cmd-results");
    box.innerHTML = "";
    const matches = state.catalog
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.label_ru.toLowerCase().includes(q) || c.label_en.toLowerCase().includes(q))
      .slice(0, 14);

    const sectionToTab = {
      aim: "reticle", crosshair: "reticle",
      viewmodel: "viewmodel", hud: "viewmodel",
      netcode: "engine", audio: "engine", engine: "engine",
    };

    for (const item of matches) {
      const row = document.createElement("div");
      row.className = "cmd-item";
      row.innerHTML = `<span>${state.lang === "ru" ? item.label_ru : item.label_en}</span><code>${item.name} = ${getCvarValue(item.name)}</code>`;
      row.addEventListener("click", () => {
        closeModal("modal-cmd");
        if (item.pro_only && state.mode !== "pro") setMode("pro");
        setActiveTab(sectionToTab[item.section] || "reticle");
        const target = document.querySelector(`.prop-row[data-cvar="${item.name}"]`);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          target.style.background = "rgba(255, 140, 42, 0.14)";
          setTimeout(() => (target.style.background = ""), 1400);
        }
      });
      box.appendChild(row);
    }
  }

  function updateVmLiveSpec() {
    const el = $("#vm-live-spec");
    if (!el || !vmStage) return;
    const preset = parseInt(getCvarValue("viewmodel_presetpos") || "0", 10);
    const eff = vmStage._resolveEffectiveViewmodel ? vmStage._resolveEffectiveViewmodel() : {
      fov: getCvarValue("viewmodel_fov") || "68",
      ox: getCvarValue("viewmodel_offset_x") || "2.5",
      oy: getCvarValue("viewmodel_offset_y") || "0.0",
      oz: getCvarValue("viewmodel_offset_z") || "-1.5",
      preset,
    };
    const hand = parseInt(getCvarValue("cl_righthand") || "1", 10) !== 0 ? "R" : "L";
    const wNames = { ak47: "AK-47", awp: "AWP", deagle: "DEAGLE", karambit: "KARAMBIT", knife: vmStage.team === "t" ? "T KNIFE" : "CT KNIFE" };
    const wName = wNames[vmStage.weapon] || "AK-47";
    const teamTag = vmStage.team === "t" ? "T PHOENIX" : "CT SAS";
    el.textContent = `${wName} · ${teamTag} · FOV ${eff.fov} · X ${eff.ox} · Y ${eff.oy} · Z ${eff.oz} · ${hand} · ${vmStage.aspect}`;

    const presetNames = { 0: "Custom", 1: "Desktop (1)", 2: "Couch (2)", 3: "Classic (3)" };
    const gEl = $("#vmt-geom-val");
    if (gEl) gEl.textContent = `FOV ${eff.fov}° · ${hand} · ${presetNames[preset] || `Preset ${preset}`}`;
    const rEl = $("#vmt-radar-val");
    if (rEl) rEl.textContent = `Zoom ${getCvarValue("cl_radar_scale") || "0.4"} · HUD ${getCvarValue("cl_hud_radar_scale") || "1.1"}`;
    const aEl = $("#vmt-aspect-val");
    if (aEl) {
      const lblMap = { "16:9": "16:9 Native · 1.00×", "16:10s": "16:10 Stretch · 1.11×", "4:3s": "4:3 Stretch · 1.33×", "4:3b": "4:3 Black Bars · 1.00×" };
      aEl.textContent = lblMap[vmStage.aspect] || vmStage.aspect;
    }
    const hEl = $("#vmt-hud-val");
    if (hEl) {
      const hs = getCvarValue("hud_scaling") || "0.85";
      const sx = Math.round(parseFloat(getCvarValue("safezonex") || "0.95") * 100);
      const sy = Math.round(parseFloat(getCvarValue("safezoney") || "0.95") * 100);
      hEl.textContent = `Scale ${hs} · Safe ${sx}%×${sy}%`;
    }
    const unlockBtn = $("#btn-vm-unlock-preset");
    if (unlockBtn) unlockBtn.classList.toggle("hidden", preset === 0);
  }

  function updateNetconBadge() {
    const pill = $("#btn-live-csgo");
    const lbl = $("#live-csgo-label");
    const panelState = $("#netcon-panel-state");
    const port = state.preferences.netcon_port || 2121;
    if (pill) pill.classList.toggle("online", state.netconConnected);
    if (lbl) {
      lbl.textContent = state.netconConnected
        ? `LIVE :${port}${state.netconAutoPush ? " AUTO" : ""}`
        : `NETCON OFF`;
    }
    if (panelState) {
      panelState.textContent = state.netconConnected
        ? `ONLINE · 127.0.0.1:${port}`
        : `OFFLINE · 127.0.0.1:${port}`;
      panelState.className = `muted-small ${state.netconConnected ? "c-mint" : ""}`;
    }
  }

  async function testNetconConnection(silent = false) {
    const port = parseInt($("#netcon-port-input")?.value || state.preferences.netcon_port || 2121, 10) || 2121;
    state.preferences.netcon_port = port;
    try {
      const res = await api("/api/netcon/status", { host: "127.0.0.1", port });
      state.netconConnected = Boolean(res.connected);
      updateNetconBadge();
      if (!silent) {
        if (state.netconConnected) {
          toast(`CS:GO Live connected (127.0.0.1:${port} · ${res.latency_ms} ms)`, "info");
        } else {
          toast(`CS:GO not listening on :${port}. Launch game with -netconport ${port}`, "warn");
        }
      }
    } catch (err) {
      state.netconConnected = false;
      updateNetconBadge();
      if (!silent) toast(err.message, "error");
    }
  }

  function queueNetconCvarPush(name, value) {
    const row = document.querySelector(`.prop-row[data-cvar="${name}"]`);
    if (row) {
      row.classList.add("live-flash");
      setTimeout(() => row.classList.remove("live-flash"), 450);
    }
    clearTimeout(netconPushTimer);
    netconPushTimer = setTimeout(async () => {
      try {
        const port = state.preferences.netcon_port || 2121;
        await api("/api/netcon/push", { host: "127.0.0.1", port, commands: [`${name} "${value}"`] });
      } catch (_) {}
    }, 65);
  }

  function collectLiveCvarCommands() {
    const cmds = [];
    for (const [k, v] of Object.entries(state.cvars)) {
      if (
        k.startsWith("cl_crosshair") ||
        k.startsWith("viewmodel_") ||
        k.startsWith("cl_hud") ||
        k.startsWith("cl_radar") ||
        k.startsWith("net_graph") ||
        ["cl_righthand", "hud_scaling", "safezonex", "safezoney", "cl_showloadout", "sensitivity", "zoom_sensitivity_ratio_mouse", "m_rawinput"].includes(k)
      ) {
        cmds.push(`${k} "${v}"`);
      }
    }
    return cmds;
  }

  async function pushAllToNetcon() {
    const port = state.preferences.netcon_port || 2121;
    const cmds = collectLiveCvarCommands();
    if (!cmds.length) return;
    try {
      const res = await api("/api/netcon/push", { host: "127.0.0.1", port, commands: cmds });
      if (res.ok) {
        state.netconConnected = true;
        updateNetconBadge();
        toast(`Live pushed ${res.sent} CVars -> CS:GO :${port}`, "info");
      } else {
        state.netconConnected = false;
        updateNetconBadge();
        toast(`Live push failed: ${res.error}`, "error");
      }
    } catch (err) {
      toast(err.message, "error");
    }
  }

  function populateVideoTargetSelect() {
    const sel = $("#video-target-select");
    if (!sel) return;
    const opts = [];
    for (const acc of (state.environment?.accounts || [])) {
      if (acc.video_txt_path) {
        opts.push({
          path: acc.video_txt_path,
          label: `${acc.persona_name} (${acc.steam3}) — ${acc.video_txt_exists ? "video.txt" : "create video.txt"}`,
        });
      }
    }
    if (state.environment?.local_video_txt) {
      opts.push({ path: state.environment.local_video_txt, label: "Local Sandbox — video.txt" });
    }
    sel.innerHTML = "";
    for (const o of opts) {
      const optEl = document.createElement("option");
      optEl.value = o.path;
      optEl.textContent = o.label;
      if (o.path === state.video.path) optEl.selected = true;
      sel.appendChild(optEl);
    }
    const badge = $("#video-status-badge");
    if (badge) {
      badge.textContent = state.video.exists ? "LIVE VDF" : "NEW TEMPLATE";
      badge.className = `muted-small ${state.video.exists ? "c-mint" : "c-amber"}`;
    }
  }

  function renderVideoEditor() {
    const box = $("#video-controls");
    if (!box) return;
    box.innerHTML = "";
    const lang = state.lang;
    const vals = state.video.values || {};

    for (const item of state.videoCatalog) {
      const row = document.createElement("div");
      row.className = "video-row";
      const val = String(vals[item.key] ?? item.default);

      const meta = document.createElement("div");
      meta.className = "video-row-meta";
      meta.innerHTML = `
        <div class="video-row-label">${escapeHtml(lang === "ru" ? item.label_ru : item.label_en)}</div>
        <div class="video-row-key">${escapeHtml(item.key)} = ${escapeHtml(val)}</div>
        <div class="video-row-desc">${escapeHtml(lang === "ru" ? item.desc_ru : item.desc_en)}</div>
      `;

      const ctrl = document.createElement("div");
      ctrl.className = "video-row-ctrl";

      if (item.type === "bool") {
        const isOn = val === "1";
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = `tactile-toggle${isOn ? " on" : ""}`;
        toggle.addEventListener("click", () => {
          const next = toggle.classList.contains("on") ? "0" : "1";
          toggle.classList.toggle("on", next === "1");
          state.video.values[item.key] = next;
          meta.querySelector(".video-row-key").textContent = `${item.key} = ${next}`;
        });
        ctrl.appendChild(toggle);
      } else if (item.type === "enum") {
        const sel = document.createElement("select");
        sel.className = "video-select";
        for (const o of item.options) {
          const opt = document.createElement("option");
          opt.value = o.value;
          opt.textContent = lang === "ru" ? o.label_ru : o.label_en;
          if (String(o.value) === val) opt.selected = true;
          sel.appendChild(opt);
        }
        if (!item.options.some((o) => String(o.value) === val)) {
          const customOpt = document.createElement("option");
          customOpt.value = val;
          customOpt.textContent = `${val} (custom)`;
          customOpt.selected = true;
          sel.appendChild(customOpt);
        }
        sel.addEventListener("change", (e) => {
          state.video.values[item.key] = e.target.value;
          meta.querySelector(".video-row-key").textContent = `${item.key} = ${e.target.value}`;
        });
        ctrl.appendChild(sel);
      } else {
        const range = document.createElement("input");
        range.type = "range";
        range.min = item.min ?? 1.6;
        range.max = item.max ?? 2.6;
        range.step = item.step ?? 0.05;
        range.value = parseFloat(val) || item.default;
        range.style.width = "100px";
        const num = document.createElement("input");
        num.type = "number";
        num.className = "prop-num";
        num.min = range.min;
        num.max = range.max;
        num.step = range.step;
        num.value = val;
        range.addEventListener("input", (e) => {
          num.value = e.target.value;
          state.video.values[item.key] = e.target.value;
          meta.querySelector(".video-row-key").textContent = `${item.key} = ${e.target.value}`;
          updateSliderVisual(range, "var(--amber)");
        });
        num.addEventListener("input", (e) => {
          range.value = e.target.value;
          state.video.values[item.key] = e.target.value;
          meta.querySelector(".video-row-key").textContent = `${item.key} = ${e.target.value}`;
          updateSliderVisual(range, "var(--amber)");
        });
        updateSliderVisual(range, "var(--amber)");
        ctrl.appendChild(range);
        ctrl.appendChild(num);
      }

      row.appendChild(meta);
      row.appendChild(ctrl);
      box.appendChild(row);
    }
    populateVideoTargetSelect();
  }

  function openBackupConsentModal() {
    $("#chk-pref-notify").checked = state.preferences.notifications_enabled !== false;
    openModal("modal-backup-consent");
  }

  async function saveUserPreferences(updates) {
    try {
      const res = await api("/api/preferences", updates);
      state.preferences = res.preferences || state.preferences;
      updateNetconBadge();
      toast(t("prefs_saved"), "info", true);
    } catch (err) {
      toast(err.message, "error");
    }
  }

  function requestSaveCfg(overridePath = null, overrideName = null) {
    const targetPath = overridePath || state.activeFilePath;
    if (!targetPath) return;
    state.pendingSave = {
      kind: "cfg",
      path: targetPath,
      name: overrideName || state.activeFileName,
      closeFilesModal: Boolean(overridePath),
    };
    $("#confirm-save-path").textContent = targetPath;
    const addN = lastDiff.added || 0;
    const remN = lastDiff.removed || 0;
    $("#confirm-save-diff").textContent =
      lastDiff.changed
        ? `+${addN} / -${remN} lines modified`
        : state.isVirtual
        ? "New config file will be created"
        : "No pending diff vs disk — write current buffer anyway";
    $("#chk-confirm-backup").checked = state.preferences.auto_backup_consent === "granted";
    $("#wrap-confirm-netcon").classList.toggle("hidden", !state.netconConnected);
    $("#chk-confirm-netcon").checked = state.netconConnected;
    openModal("modal-save-confirm");
  }

  async function requestSaveVideo() {
    if (!state.video.path) return;
    state.pendingSave = { kind: "video", path: state.video.path };
    $("#confirm-save-path").textContent = state.video.path;
    try {
      const prev = await api("/api/video/serialize", {
        values: state.video.values,
        original_raw: state.video.original_raw,
      });
      const n = prev.diff?.changed_count ?? 0;
      $("#confirm-save-diff").textContent = n > 0 ? `${n} VideoConfig keys modified` : "Write updated video.txt VDF";
    } catch (_) {
      $("#confirm-save-diff").textContent = "Write updated video.txt VDF";
    }
    $("#chk-confirm-backup").checked = state.preferences.auto_backup_consent === "granted";
    $("#wrap-confirm-netcon").classList.add("hidden");
    openModal("modal-save-confirm");
  }

  async function executePendingSave() {
    const pending = state.pendingSave;
    if (!pending) return;
    const createBackup = $("#chk-confirm-backup").checked;
    const doNetcon = !$("#wrap-confirm-netcon").classList.contains("hidden") && $("#chk-confirm-netcon").checked;
    closeModal("modal-save-confirm");

    try {
      if (pending.kind === "cfg") {
        const res = await api("/api/save", {
          path: pending.path,
          raw_text: state.bufferRawText,
          create_backup: createBackup,
        });
        state.activeFilePath = pending.path;
        state.activeFileName = pending.name || pending.path.split(/[\\/]/).pop();
        state.diskRawText = state.bufferRawText;
        state.isVirtual = false;
        state.backups = res.backups || [];
        state.environment = res.environment || state.environment;
        if (pending.closeFilesModal) closeModal("modal-files");
        renderDiff({ changed: false, added: 0, removed: 0, lines: [] });
        updateDirtyUI();
        const backupNote = res.saved?.backup_created ? t("saved_ok") : t("saved_no_backup");
        toast(`${backupNote} → ${state.activeFileName}`, "ok");
        if (doNetcon) await pushAllToNetcon();
      } else if (pending.kind === "video") {
        const res = await api("/api/video/save", {
          path: state.video.path,
          values: state.video.values,
          original_raw: state.video.original_raw,
          create_backup: createBackup,
        });
        state.video.exists = true;
        state.video.raw_text = res.raw_text;
        state.video.original_raw = res.raw_text;
        state.video.values = res.values || state.video.values;
        state.backups = res.backups || [];
        state.environment = res.environment || state.environment;
        populateVideoTargetSelect();
        const backupNote = res.saved?.backup_created ? t("saved_ok") : t("saved_no_backup");
        toast(`${backupNote} → video.txt`, "ok");
      }
    } catch (err) {
      toast(err.message, "error");
    } finally {
      state.pendingSave = null;
    }
  }

  function openCardPreviewModal() {
    if (!window.CalibreCardExporter) return;
    const dataUrl = window.CalibreCardExporter.exportCardDataUrl(state, state.lang);
    $("#card-preview-img").src = dataUrl;
    openModal("modal-card-preview");
  }

  async function saveActiveFile() {
    requestSaveCfg();
  }

  function wireEvents() {
    $$(".spine-btn").forEach((btn) =>
      btn.addEventListener("click", () => setActiveTab(btn.dataset.tab))
    );
    $$("#mode-switch .depth-btn").forEach((btn) =>
      btn.addEventListener("click", () => setMode(btn.dataset.mode))
    );
    $("#btn-lang").addEventListener("click", () => {
      state.lang = state.lang === "ru" ? "en" : "ru";
      applyLocale();
    });
    $("#btn-toggle-drawer").addEventListener("click", () => {
      $("#code-studio").classList.toggle("collapsed");
      $("#pane-resizer").classList.toggle("hidden", $("#code-studio").classList.contains("collapsed"));
    });
    $("#btn-save").addEventListener("click", saveActiveFile);

    // Viewfinder mode, Panorama carousel & sim controls
    $$("#view-mode-switcher .v-pill").forEach((btn) =>
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.vmode === "full" ? "full" : "panorama";
        state.viewMode = nextMode;
        viewfinder.setMode(nextMode);
        syncCrosshairViewportUI();
      })
    );

    $$("#map-switcher .v-pill").forEach((btn) =>
      btn.addEventListener("click", () => {
        const mapKey = btn.dataset.map;
        const inPano = Boolean(window.PANORAMA_SCENES && window.PANORAMA_SCENES[mapKey]);
        if (state.viewMode === "panorama" && !inPano) {
          state.viewMode = "full";
          viewfinder.setMode("full");
        }
        viewfinder.setMap(mapKey);
        syncCrosshairViewportUI();
      })
    );

    $("#btn-pano-prev").addEventListener("click", () => {
      viewfinder.cyclePanoramaMap(-1);
      syncCrosshairViewportUI();
    });
    $("#btn-pano-next").addEventListener("click", () => {
      viewfinder.cyclePanoramaMap(1);
      syncCrosshairViewportUI();
    });
    $("#btn-cycle-move").addEventListener("click", () => {
      const next = viewfinder.cycleMoveState();
      state.simMoving = next === "walk" || next === "run";
      syncCrosshairViewportUI();
    });

    const btnFire = $("#btn-sim-fire");
    btnFire.addEventListener("mousedown", () => { state.simFiring = true; viewfinder.setSim(true, state.simMoving); btnFire.classList.add("active"); });
    window.addEventListener("mouseup", () => { if (state.simFiring) { state.simFiring = false; viewfinder.setSim(false, state.simMoving); btnFire.classList.remove("active"); } });
    $("#btn-reset-aim").addEventListener("click", () => viewfinder.resetAim());
    $("#btn-loupe").addEventListener("click", (e) => {
      viewfinder.showLoupe = !viewfinder.showLoupe;
      e.currentTarget.classList.toggle("active", viewfinder.showLoupe);
      $("#loupe-frame").classList.toggle("hidden", !viewfinder.showLoupe);
    });

    $("#btn-pano-share").addEventListener("click", async () => {
      const inp = $("#sharecode-input");
      const code = inp ? inp.value.trim() : "";
      if (code) {
        try { await navigator.clipboard.writeText(code); toast(`${t("copied_ok")}: ${code}`); } catch (_) {}
      }
      if (inp) { inp.focus(); inp.select(); }
    });
    $("#btn-pano-undo").addEventListener("click", () => {
      for (const k of Object.keys(state.cvars)) {
        if (k.startsWith("cl_crosshair") || k === "cl_fixedcrosshairgap") delete state.cvars[k];
      }
      Object.assign(state.cvars, state.initialCrosshairCvars || {});
      renderAllControls();
      scheduleSerialize();
      toast(t("pano_undone"));
    });
    $("#btn-pano-reset").addEventListener("click", () => {
      for (const k of Object.keys(state.cvars)) {
        if (k.startsWith("cl_crosshair") || k === "cl_fixedcrosshairgap") delete state.cvars[k];
      }
      Object.assign(state.cvars, {
        cl_crosshairstyle: "4",
        cl_crosshaircolor: "1",
        cl_crosshairsize: "2.0",
        cl_crosshairthickness: "0.5",
        cl_crosshairgap: "-3.0",
        cl_crosshairdot: "0",
        cl_crosshair_drawoutline: "0",
        cl_crosshair_t: "0",
        cl_crosshairusealpha: "1",
        cl_crosshairalpha: "255",
      });
      renderAllControls();
      scheduleSerialize();
      toast(t("pano_reset_done"));
    });

    // Share code
    $("#btn-sc-import").addEventListener("click", () => {
      const code = $("#sharecode-input").value.trim();
      try {
        const decoded = window.CalibreShareCode.decodeShareCode(code);
        Object.assign(state.cvars, decoded);
        renderAllControls();
        scheduleSerialize();
        toast("Crosshair imported from Share Code");
      } catch (err) {
        toast(err.message, "error");
      }
    });
    $("#btn-sc-copy").addEventListener("click", async () => {
      const code = $("#sharecode-input").value.trim();
      if (!code) return;
      await navigator.clipboard.writeText(code);
      toast(`${t("copied_ok")}: ${code}`);
    });

    $$("[data-ch-preset]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const p = btn.dataset.chPreset;
        if (p === "dot") Object.assign(state.cvars, { cl_crosshairstyle: "4", cl_crosshairsize: "0", cl_crosshairthickness: "2.0", cl_crosshairdot: "1", cl_crosshair_drawoutline: "1", cl_crosshair_t: "0" });
        else if (p === "t") Object.assign(state.cvars, { cl_crosshairstyle: "4", cl_crosshairsize: "2.5", cl_crosshairthickness: "0.5", cl_crosshairgap: "-2.5", cl_crosshair_t: "1", cl_crosshairdot: "0" });
        else Object.assign(state.cvars, { cl_crosshairstyle: "4", cl_crosshairsize: "2.0", cl_crosshairthickness: "0.5", cl_crosshairgap: "-3.0", cl_crosshair_t: "0", cl_crosshairdot: "0", cl_crosshair_drawoutline: "0" });
        renderAllControls();
        updateVmLiveSpec();
        scheduleSerialize();
        if (state.netconConnected && state.netconAutoPush) pushAllToNetcon();
      })
    );

    $("#mouse-dpi").addEventListener("input", (e) => {
      state.mouseDpi = parseFloat(e.target.value) || 800;
      updateBallisticsUI();
    });
    $("#mouse-dpi").addEventListener("change", (e) => {
      const dpiVal = Math.max(50, Math.min(32000, Math.round(parseFloat(e.target.value) || 800)));
      state.mouseDpi = dpiVal;
      updateBallisticsUI();
      saveUserPreferences({ mouse_dpi: dpiVal });
    });

    // Viewmodel Studio controls
    $$("#vm-scene-switcher .v-pill").forEach((btn) =>
      btn.addEventListener("click", () => {
        $$("#vm-scene-switcher .v-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        vmStage.setScene(btn.dataset.vmscene);
      })
    );
    $$("#vm-weapon-switcher .v-pill").forEach((btn) =>
      btn.addEventListener("click", () => {
        $$("#vm-weapon-switcher .v-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        vmStage.setWeapon(btn.dataset.weapon);
        updateVmLiveSpec();
      })
    );
    $$("#vm-team-switcher .v-pill").forEach((btn) =>
      btn.addEventListener("click", () => {
        $$("#vm-team-switcher .v-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        vmStage.setTeam(btn.dataset.team);
        const kIcon = $("#vm-knife-pill-icon");
        if (kIcon) kIcon.src = btn.dataset.team === "t" ? "/assets/hud/svg/knife_t.svg" : "/assets/hud/svg/knife.svg";
        updateVmLiveSpec();
      })
    );
    $("#btn-vm-bob").addEventListener("click", (e) => {
      const next = !vmStage.bobActive;
      e.currentTarget.classList.toggle("active", next);
      vmStage.setBobSim(next);
    });
    const vmFireBtn = $("#btn-vm-fire");
    if (vmFireBtn) {
      vmFireBtn.addEventListener("mousedown", () => { vmStage.setFireSim(true); vmFireBtn.classList.add("active"); });
      window.addEventListener("mouseup", () => { if (vmStage.firing) { vmStage.setFireSim(false); vmFireBtn.classList.remove("active"); } });
    }
    const vmSafeBtn = $("#btn-vm-safezone");
    if (vmSafeBtn) {
      vmSafeBtn.addEventListener("click", (e) => {
        const next = !vmStage.showSafezone;
        e.currentTarget.classList.toggle("active", next);
        vmStage.setSafezoneGuide(next);
      });
    }
    $$("[data-aspect]").forEach((btn) =>
      btn.addEventListener("click", () => {
        $$("[data-aspect]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        vmStage.setAspect(btn.dataset.aspect);
        updateVmLiveSpec();
      })
    );
    $$("[data-vm-preset]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const p = btn.dataset.vmPreset;
        if (p === "comp") Object.assign(state.cvars, { viewmodel_fov: "68", viewmodel_offset_x: "2.5", viewmodel_offset_y: "0.0", viewmodel_offset_z: "-1.5", viewmodel_presetpos: "0", cl_righthand: "1" });
        else if (p === "classic") Object.assign(state.cvars, { viewmodel_fov: "68", viewmodel_offset_x: "2.5", viewmodel_offset_y: "0.0", viewmodel_offset_z: "-1.5", viewmodel_presetpos: "3", cl_righthand: "1" });
        else if (p === "desktop") Object.assign(state.cvars, { viewmodel_fov: "60", viewmodel_offset_x: "1.0", viewmodel_offset_y: "1.0", viewmodel_offset_z: "-1.0", viewmodel_presetpos: "1", cl_righthand: "1" });
        else if (p === "couch") Object.assign(state.cvars, { viewmodel_fov: "54", viewmodel_offset_x: "0.0", viewmodel_offset_y: "0.0", viewmodel_offset_z: "0.0", viewmodel_presetpos: "2", cl_righthand: "1" });
        else if (p === "quake") Object.assign(state.cvars, { viewmodel_fov: "68", viewmodel_offset_x: "-2.0", viewmodel_offset_y: "2.0", viewmodel_offset_z: "-2.0", viewmodel_presetpos: "0" });
        else if (p === "left") Object.assign(state.cvars, { cl_righthand: getCvarValue("cl_righthand") === "1" ? "0" : "1" });
        renderAllControls();
        updateVmLiveSpec();
        scheduleSerialize();
        if (state.netconConnected && state.netconAutoPush) pushAllToNetcon();
      })
    );
    $$("[data-bob-preset]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const bp = btn.dataset.bobPreset;
        if (bp === "frozen") {
          Object.assign(state.cvars, {
            cl_bob_lower_amt: "5",
            cl_bobamt_lat: "0.1",
            cl_bobamt_vert: "0.1",
            cl_viewmodel_shift_left_amt: "0.5",
            cl_viewmodel_shift_right_amt: "0.25",
          });
        } else if (bp === "default") {
          Object.assign(state.cvars, {
            cl_bob_lower_amt: "21",
            cl_bobamt_lat: "0.4",
            cl_bobamt_vert: "0.25",
            cl_viewmodel_shift_left_amt: "1.5",
            cl_viewmodel_shift_right_amt: "0.75",
          });
        }
        $$("[data-bob-preset]").forEach((b) => b.classList.toggle("active", b === btn));
        if (vmStage && !vmStage.bobActive) {
          vmStage.setBobSim(true);
          const bb = $("#btn-vm-bob");
          if (bb) bb.classList.add("active");
        }
        renderAllControls();
        updateVmLiveSpec();
        scheduleSerialize();
        if (state.netconConnected && state.netconAutoPush) pushAllToNetcon();
      })
    );
    $$("[data-hud-preset]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const hp = btn.dataset.hudPreset;
        if (hp === "esea") {
          Object.assign(state.cvars, {
            hud_scaling: "0.85", cl_hud_color: "2", cl_hud_background_alpha: "0.5",
            cl_hud_playercount_showcount: "1", cl_hud_playercount_pos: "0",
            cl_hud_healthammo_style: "0", cl_showloadout: "1", cl_hud_bomb_under_radar: "1",
            safezonex: "0.95", safezoney: "0.95", cl_radar_scale: "0.4", cl_hud_radar_scale: "1.15",
            cl_radar_always_centered: "0", cl_radar_rotate: "1",
          });
        } else if (hp === "minimal") {
          Object.assign(state.cvars, {
            hud_scaling: "0.75", cl_hud_color: "1", cl_hud_background_alpha: "0.25",
            cl_hud_playercount_showcount: "1", cl_hud_healthammo_style: "1",
            cl_showloadout: "0", safezonex: "1.0", safezoney: "1.0",
            cl_radar_scale: "0.35", cl_hud_radar_scale: "1.1",
          });
        }
        renderAllControls();
        updateVmLiveSpec();
        scheduleSerialize();
        if (state.netconConnected && state.netconAutoPush) pushAllToNetcon();
      })
    );
    const unlockPresetBtn = $("#btn-vm-unlock-preset");
    if (unlockPresetBtn) {
      unlockPresetBtn.addEventListener("click", () => {
        setCvarValue("viewmodel_presetpos", "0");
        renderAllControls();
        updateVmLiveSpec();
      });
    }

    // Keymatrix
    $("#btn-apply-bind").addEventListener("click", () => {
      const cmd = $("#bind-cmd-input").value.trim();
      if (cmd) state.binds[state.selectedKey] = cmd;
      else delete state.binds[state.selectedKey];
      renderKeyboardMatrix();
      scheduleSerialize();
    });
    $("#btn-unbind-key").addEventListener("click", () => {
      delete state.binds[state.selectedKey];
      renderKeyboardMatrix();
      scheduleSerialize();
    });
    $("#btn-listen-key").addEventListener("click", () => {
      state.listeningKey = !state.listeningKey;
      $("#btn-listen-key").textContent = state.listeningKey ? t("listening_key") : t("listen_key");
    });

    $("#btn-tick-128").addEventListener("click", () => {
      $("#btn-tick-128").classList.add("active");
      $("#btn-tick-64").classList.remove("active");
      Object.assign(state.cvars, { rate: "786432", cl_updaterate: "128", cl_cmdrate: "128", cl_interp_ratio: "1", cl_interp: "0" });
      renderAllControls();
      scheduleSerialize();
    });
    $("#btn-tick-64").addEventListener("click", () => {
      $("#btn-tick-64").classList.add("active");
      $("#btn-tick-128").classList.remove("active");
      Object.assign(state.cvars, { rate: "786432", cl_updaterate: "64", cl_cmdrate: "64", cl_interp_ratio: "1", cl_interp: "0" });
      renderAllControls();
      scheduleSerialize();
    });
    $("#btn-copy-launch").addEventListener("click", async () => {
      await navigator.clipboard.writeText($("#launch-output").textContent);
      toast(t("copied_ok"));
    });

    $$("#merge-scope .depth-btn").forEach((btn) =>
      btn.addEventListener("click", () => {
        $$("#merge-scope .depth-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.mergeScope = btn.dataset.scope;
      })
    );

    const editor = $("#raw-cfg-editor");
    const highlight = $("#code-highlight");
    editor.addEventListener("scroll", () => {
      highlight.scrollTop = editor.scrollTop;
      highlight.scrollLeft = editor.scrollLeft;
    });
    editor.addEventListener("input", () => {
      const txt = editor.value;
      state.bufferRawText = txt;
      highlight.innerHTML = highlightCfg(txt) + "\n";
      $("#code-lines-count").textContent = `${txt.split("\n").length} lines`;
      $("#sync-status").textContent = "RAW EDIT";
      $("#sync-status").classList.add("editing");
      updateDirtyUI();

      clearTimeout(parseRawTimer);
      parseRawTimer = setTimeout(async () => {
        try {
          const res = await api("/api/parse-raw", { raw_text: txt });
          state.cvars = res.parsed.cvars || {};
          state.binds = res.parsed.binds || {};
          state.aliases = res.parsed.aliases || {};
          state.customLines = res.parsed.custom_lines || [];
          updateDiagnosticsUI(res.parsed.diagnostics || []);
          renderAllControls();
          renderKeyboardMatrix();
          renderMacrosAndAliases();
          $("#sync-status").textContent = "SYNCED";
          $("#sync-status").classList.remove("editing");
        } catch (_) {}
      }, 280);
    });

    $$("#code-view-switch .depth-btn").forEach((btn) =>
      btn.addEventListener("click", () => {
        $$("#code-view-switch .depth-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.codeView = btn.dataset.codeview;
        $("#code-view-panel").classList.toggle("hidden", state.codeView !== "code");
        $("#diff-view-panel").classList.toggle("hidden", state.codeView !== "diff");
      })
    );
    $("#serialize-mode").addEventListener("change", (e) => {
      state.serializeMode = e.target.value;
      scheduleSerialize();
    });
    $("#chk-host-writeconfig").addEventListener("change", (e) => {
      state.ensureHostWriteconfig = e.target.checked;
      scheduleSerialize();
    });
    $("#btn-copy-console").addEventListener("click", async () => {
      const cmds = collectLiveCvarCommands().join("; ");
      if (!cmds) return;
      await navigator.clipboard.writeText(cmds);
      toast(t("copied_console"));
    });
    $("#btn-copy-cfg").addEventListener("click", async () => {
      await navigator.clipboard.writeText(state.bufferRawText);
      toast(t("copied_ok"));
    });
    $("#btn-revert").addEventListener("click", async () => {
      if (state.isVirtual || state.bufferRawText === state.diskRawText) return;
      const res = await api("/api/parse-raw", { raw_text: state.diskRawText });
      applyLoadedFile({
        path: state.activeFilePath,
        name: state.activeFileName,
        is_virtual: false,
        raw_text: state.diskRawText,
        parsed: res.parsed,
      });
      toast(t("reverted_ok"), "info");
    });

    $("#btn-file-menu").addEventListener("click", () => { renderSteamDiscoveryModal(); openModal("modal-files"); });

    // Semantic Two-.cfg Diff & Selective Section Merge
    let lastCfgDiffResult = null;
    const renderCfgDiffDiscovered = () => {
      const box = $("#cfgdiff-discovered");
      if (!box) return;
      box.innerHTML = "";
      const env = state.environment || {};
      const allFiles = [];
      const skipRe = /^(ai|config\.360|config_default|controller.*|default|entity|game|game360|gamemode_.*|listenserver|server|undo360.*|valve)\.cfg$/i;
      for (const acc of env.accounts || []) {
        for (const f of acc.files || []) allFiles.push({ label: `${acc.persona_name}/${f.name}`, path: f.path });
      }
      for (const f of env.local_files || []) {
        allFiles.push({ label: `local/${f.name}`, path: f.path });
      }
      for (const gd of env.game_cfg_dirs || []) {
        for (const f of gd.files || []) {
          if (!skipRe.test(f.name)) allFiles.push({ label: `${gd.label}/${f.name}`, path: f.path });
        }
      }
      for (const item of allFiles.slice(0, 10)) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "file-chip";
        chip.textContent = item.label;
        chip.addEventListener("click", () => runCfgDiff({ right_path: item.path }));
        box.appendChild(chip);
      }
    };

    const renderCfgDiffResult = (res) => {
      lastCfgDiffResult = res;
      const statsEl = $("#cfgdiff-stats");
      const secEl = $("#cfgdiff-sections");
      const applyBtn = $("#btn-cfgdiff-apply");
      $("#cfgdiff-name-a").textContent = state.activeFileName || "autoexec.cfg";
      $("#cfgdiff-name-b").textContent = res.right_name || "compare.cfg";
      statsEl.innerHTML = `<span class="c-mint">+${res.total_added}</span> <span class="c-amber">~${res.total_changed}</span> <span style="color:var(--crimson)">-${res.total_removed}</span>`;
      secEl.innerHTML = "";
      if (!res.sections || !res.sections.length) {
        secEl.innerHTML = `<div class="muted-small" style="padding:14px 4px">${escapeHtml(t("cfgdiff_same"))}</div>`;
        applyBtn.disabled = true;
        return;
      }
      for (const sec of res.sections) {
        const card = document.createElement("div");
        card.className = "diff-sec-card";
        const secLabel = t(`sec_${sec.id}`) || sec.id.toUpperCase();
        const rowsHtml = sec.rows.map((r) => `
          <tr class="${r.status}">
            <td>${escapeHtml(r.key)}</td>
            <td>${r.left ? escapeHtml(r.left) : "—"}</td>
            <td>${r.right ? escapeHtml(r.right) : "—"}</td>
          </tr>
        `).join("");
        card.innerHTML = `
          <div class="diff-sec-head">
            <label>
              <input type="checkbox" class="cfgdiff-sec-chk" data-sec="${escapeHtml(sec.id)}" checked />
              <span>${escapeHtml(secLabel)}</span>
            </label>
            <span class="muted-small">+${sec.added} / ~${sec.changed} / -${sec.removed}</span>
          </div>
          <table class="diff-sec-table"><tbody>${rowsHtml}</tbody></table>
        `;
        secEl.appendChild(card);
      }
      const syncApplyDisabled = () => {
        const any = $$(".cfgdiff-sec-chk").some((c) => c.checked);
        applyBtn.disabled = !any;
      };
      $$(".cfgdiff-sec-chk").forEach((c) => c.addEventListener("change", syncApplyDisabled));
      syncApplyDisabled();
    };

    const runCfgDiff = async (opts) => {
      try {
        const res = await api("/api/cfg/compare", {
          left_text: state.bufferRawText || $("#raw-cfg-editor").value || "",
          ...opts,
        });
        renderCfgDiffResult(res);
      } catch (err) {
        toast(err.message || "Compare failed", "error");
      }
    };

    const openDiffBtn = $("#btn-open-cfg-diff");
    if (openDiffBtn) {
      openDiffBtn.addEventListener("click", () => {
        $("#cfgdiff-name-a").textContent = state.activeFileName || "autoexec.cfg";
        $("#cfgdiff-name-b").textContent = "—";
        $("#cfgdiff-stats").innerHTML = "";
        $("#cfgdiff-sections").innerHTML = `<div class="muted-small" style="padding:14px 4px">${escapeHtml(t("cfgdiff_empty"))}</div>`;
        $("#btn-cfgdiff-apply").disabled = true;
        renderCfgDiffDiscovered();
        openModal("modal-cfg-diff");
      });
    }
    const pickDiffBtn = $("#btn-cfgdiff-pick");
    if (pickDiffBtn) {
      pickDiffBtn.addEventListener("click", async () => {
        const picked = await api("/api/pick-file", { initial_dir: state.activeFilePath });
        if (picked && picked.path) await runCfgDiff({ right_path: picked.path });
      });
    }
    const pasteDiffBtn = $("#btn-cfgdiff-run-paste");
    if (pasteDiffBtn) {
      pasteDiffBtn.addEventListener("click", async () => {
        const rawB = $("#cfgdiff-paste-b").value || "";
        if (!rawB.trim()) return;
        await runCfgDiff({ right_text: rawB, right_name: "pasted.cfg" });
      });
    }
    const applyDiffBtn = $("#btn-cfgdiff-apply");
    if (applyDiffBtn) {
      applyDiffBtn.addEventListener("click", () => {
        if (!lastCfgDiffResult) return;
        const checked = new Set($$(".cfgdiff-sec-chk").filter((c) => c.checked).map((c) => c.dataset.sec));
        if (!checked.size) return;
        for (const sec of lastCfgDiffResult.sections || []) {
          if (!checked.has(sec.id)) continue;
          for (const r of sec.rows) {
            if (r.status === "removed") continue;
            if (r.kind === "cvar") {
              state.cvars[r.key] = r.right;
            } else if (r.kind === "bind") {
              state.binds[r.key] = r.right;
            } else if (r.kind === "alias") {
              state.aliases[r.key] = r.right;
            }
          }
        }
        renderAllControls();
        renderKeyboardMatrix();
        renderMacrosAndAliases();
        updateVmLiveSpec();
        scheduleSerialize();
        closeModal("modal-cfg-diff");
        toast(`${t("cfgdiff_merged")} ${lastCfgDiffResult.right_name || "compare.cfg"}`);
      });
    }
    $("#btn-diag").addEventListener("click", () => { renderDiagnosticsModal(); openModal("modal-diag"); });
    $("#btn-backups").addEventListener("click", () => { renderBackupsModal(); openModal("modal-backups"); });
    $("#btn-prefs").addEventListener("click", () => openBackupConsentModal());
    $("#btn-live-csgo").addEventListener("click", () => {
      if (state.netconConnected) {
        state.netconAutoPush = !state.netconAutoPush;
        const chk = $("#chk-live-autopush");
        if (chk) chk.checked = state.netconAutoPush;
        updateNetconBadge();
        toast(state.netconAutoPush ? "Live slider auto-sync ON" : "Live auto-sync paused", "info");
      } else {
        testNetconConnection(false);
      }
    });
    $("#btn-netcon-test").addEventListener("click", () => testNetconConnection(false));
    $("#btn-netcon-push-all").addEventListener("click", () => pushAllToNetcon());
    $("#chk-live-autopush").addEventListener("change", (e) => {
      state.netconAutoPush = e.target.checked;
      updateNetconBadge();
    });
    $("#netcon-port-input").addEventListener("change", (e) => {
      const p = parseInt(e.target.value, 10) || 2121;
      saveUserPreferences({ netcon_port: p });
    });

    $("#video-target-select").addEventListener("change", async (e) => {
      const res = await api("/api/video/open", { path: e.target.value });
      state.video = {
        path: res.path,
        exists: res.exists,
        raw_text: res.raw_text,
        original_raw: res.exists ? res.raw_text : "",
        values: res.values || {},
      };
      renderVideoEditor();
    });
    $$("[data-video-preset]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const preset = state.videoPresets[btn.dataset.videoPreset];
        if (!preset) return;
        Object.assign(state.video.values, preset.values || {});
        renderVideoEditor();
        toast(`${state.lang === "ru" ? preset.name_ru : preset.name_en}`, "info");
      })
    );
    $("#btn-save-video").addEventListener("click", () => requestSaveVideo());

    $("#btn-confirm-save").addEventListener("click", () => executePendingSave());
    $("#btn-consent-allow").addEventListener("click", async () => {
      closeModal("modal-backup-consent");
      await saveUserPreferences({
        auto_backup_consent: "granted",
        notifications_enabled: $("#chk-pref-notify").checked,
      });
    });
    $("#btn-consent-deny").addEventListener("click", async () => {
      closeModal("modal-backup-consent");
      await saveUserPreferences({
        auto_backup_consent: "denied",
        notifications_enabled: $("#chk-pref-notify").checked,
      });
    });

    $("#btn-export-card").addEventListener("click", () => openCardPreviewModal());
    $("#btn-card-copy").addEventListener("click", async () => {
      try {
        await window.CalibreCardExporter.copyCardToClipboard(state, state.lang);
        toast(t("copied_ok"), "ok");
      } catch (err) {
        toast(err.message, "error");
      }
    });
    $("#btn-card-save").addEventListener("click", async () => {
      try {
        const b64 = window.CalibreCardExporter.exportCardDataUrl(state, state.lang);
        const fname = `${(state.activeFileName || "calibre730").replace(/\.cfg$/i, "")}_card.png`;
        const res = await api("/api/save-png", { base64_png: b64, suggested_name: fname });
        if (res.saved) {
          toast(`PNG saved → ${res.path}`, "ok");
        }
      } catch (err) {
        toast(err.message, "error");
      }
    });

    $("#btn-cmd").addEventListener("click", () => { renderCmdResults(""); openModal("modal-cmd"); $("#cmd-search").value = ""; $("#cmd-search").focus(); });
    $("#cmd-search").addEventListener("input", (e) => renderCmdResults(e.target.value));

    $$("[data-close]").forEach((b) => b.addEventListener("click", () => closeModal(b.dataset.close)));
    $$(".modal-backdrop").forEach((bg) =>
      bg.addEventListener("click", (e) => { if (e.target === bg) bg.classList.add("hidden"); })
    );

    $("#btn-rescan-steam").addEventListener("click", async () => {
      state.environment = await api("/api/discover");
      renderSteamDiscoveryModal();
      toast("Steam directories rescanned");
    });
    $("#btn-pick-file").addEventListener("click", async () => {
      const picked = await api("/api/pick-file", { initial_dir: state.activeFilePath });
      if (picked.path) {
        const opened = await api("/api/open", { path: picked.path });
        applyLoadedFile(opened);
        closeModal("modal-files");
      }
    });
    $("#btn-save-as").addEventListener("click", async () => {
      const picked = await api("/api/save-as", { initial_dir: state.activeFilePath, default_name: state.activeFileName });
      if (picked.path) {
        const nextName = picked.path.split(/[\\/]/).pop();
        requestSaveCfg(picked.path, nextName);
      }
    });
    $("#btn-open-explorer").addEventListener("click", async () => {
      await api("/api/open-folder", { path: state.activeFilePath });
    });

    const resizer = $("#pane-resizer");
    const codeStudio = $("#code-studio");
    let resizing = false;
    resizer.addEventListener("mousedown", () => { resizing = true; resizer.classList.add("dragging"); });
    window.addEventListener("mousemove", (e) => {
      if (!resizing) return;
      const newWidth = Math.max(260, Math.min(680, window.innerWidth - e.clientX));
      codeStudio.style.width = `${newWidth}px`;
    });
    window.addEventListener("mouseup", () => {
      if (resizing) { resizing = false; resizer.classList.remove("dragging"); }
    });

    // Listen Key captures Keyboard + Mouse M3/M4/M5 + Wheel Up/Down cleanly
    window.addEventListener("mousedown", (e) => {
      if (!state.listeningKey || e.target.closest("#btn-listen-key")) return;
      e.preventDefault();
      e.stopPropagation();
      const mapBtn = { 0: "MOUSE1", 1: "MOUSE3", 2: "MOUSE2", 3: "MOUSE4", 4: "MOUSE5" };
      const mapped = mapBtn[e.button];
      state.listeningKey = false;
      $("#btn-listen-key").textContent = t("listen_key");
      if (mapped) selectKey(mapped);
    }, true);
    window.addEventListener("wheel", (e) => {
      if (!state.listeningKey) return;
      e.preventDefault();
      state.listeningKey = false;
      $("#btn-listen-key").textContent = t("listen_key");
      selectKey(e.deltaY < 0 ? "MWHEELUP" : "MWHEELDOWN");
    }, { passive: false });
    window.addEventListener("keydown", (e) => {
      if (state.listeningKey) {
        e.preventDefault();
        const mapped = window.CalibreKeyMatrix.mapBrowserKeyToSource(e);
        state.listeningKey = false;
        $("#btn-listen-key").textContent = t("listen_key");
        if (mapped) selectKey(mapped);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveActiveFile();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        renderCmdResults("");
        openModal("modal-cmd");
        $("#cmd-search").value = "";
        $("#cmd-search").focus();
      } else if (e.key === "Escape") {
        $$(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
      }
    });
  }

  function connectLifecycleChannel() {
    try {
      const es = new EventSource("/api/events");
      window.addEventListener("beforeunload", () => { try { es.close(); } catch (_) {} });
    } catch (_) {}
  }

  async function init() {
    viewfinder = new window.CrosshairViewfinder($("#crosshair-canvas"), $("#loupe-canvas"));
    viewfinder.onUpdate = updatePanoramaMetricsUI;
    vmStage = new window.ViewmodelStage($("#viewmodel-canvas"));
    wireEvents();
    connectLifecycleChannel();
    startOscilloscopeLoop();

    const boot = await api("/api/bootstrap");
    state.catalog = boot.catalog || [];
    state.catalogByName = Object.fromEntries(state.catalog.map((c) => [c.name, c]));
    state.proPresets = boot.pro_presets || [];
    state.recipes = boot.recipes || [];
    state.launchFlags = boot.launch_flags || [];
    state.videoCatalog = boot.video_catalog || [];
    state.videoPresets = boot.video_presets || {};
    state.preferences = boot.preferences || state.preferences;
    state.environment = boot.environment;
    state.backups = boot.backups || [];
    if (boot.video_file) {
      state.video = {
        path: boot.video_file.path || "",
        exists: Boolean(boot.video_file.exists),
        raw_text: boot.video_file.raw_text || "",
        original_raw: boot.video_file.exists ? boot.video_file.raw_text || "" : "",
        values: boot.video_file.values || {},
      };
    }

    const portInp = $("#netcon-port-input");
    if (portInp) portInp.value = String(state.preferences.netcon_port || 2121);
    if (state.preferences.mouse_dpi) {
      state.mouseDpi = state.preferences.mouse_dpi;
      const dpiInp = $("#mouse-dpi");
      if (dpiInp) dpiInp.value = String(state.mouseDpi);
    }

    applyLoadedFile(boot.active_file);
    renderBuyAndQuickBinds();
    renderLaunchFlags();
    renderVideoEditor();
    renderArchiveCards();
    applyLocale();
    updateVmLiveSpec();
    updateNetconBadge();
    testNetconConnection(true);

    if (state.preferences.auto_backup_consent === "unset") {
      setTimeout(() => openBackupConsentModal(), 450);
    }

    const hashTab = (window.location.hash || "").replace("#", "");
    if (["reticle", "viewmodel", "keymatrix", "engine", "archive"].includes(hashTab)) {
      setActiveTab(hashTab);
    }
  }

  init().catch((err) => {
    console.error(err);
    toast(`Bootstrap failed: ${err.message}`, "error");
  });
})();
