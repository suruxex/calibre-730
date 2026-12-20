/* Real CS:GO Legacy 3D WebGL Viewmodel Engine (.cvm) + Panorama HUD Compositor */
(function (global) {
  "use strict";

  const VM_SCENES = {
    inferno: "/assets/scenes/csgo_pano_inferno.webp",
    mirage: "/assets/scenes/csgo_pano_mirage.webp",
    dust2: "/assets/scenes/csgo_pano_dust2.webp",
    nuke: "/assets/scenes/csgo_pano_nuke.webp",
    cache: "/assets/scenes/csgo_pano_cache.webp",
  };

  const WEAPONS = {
    ak47: {
      id: "ak47",
      meshUrl: "/assets/models/ak47.cvm",
      armsCtUrl: "/assets/models/ak47_ct.cvm",
      armsTUrl: "/assets/models/ak47_t.cvm",
      icon: "ak47",
      name: "AK-47",
      mag: "30",
      reserve: "90",
      slot: 1,
      svgW: 72,
      svgH: 24,
      fovBias: 0,
    },
    awp: {
      id: "awp",
      meshUrl: "/assets/models/awp.cvm",
      armsCtUrl: "/assets/models/awp_ct.cvm",
      armsTUrl: "/assets/models/awp_t.cvm",
      icon: "awp",
      name: "AWP",
      mag: "5",
      reserve: "30",
      slot: 1,
      svgW: 78,
      svgH: 22,
      fovBias: 0,
    },
    deagle: {
      id: "deagle",
      meshUrl: "/assets/models/deagle.cvm",
      armsCtUrl: "/assets/models/deagle_ct.cvm",
      armsTUrl: "/assets/models/deagle_t.cvm",
      icon: "deagle",
      name: "DESERT EAGLE",
      mag: "7",
      reserve: "35",
      slot: 2,
      svgW: 50,
      svgH: 24,
      fovBias: 0,
    },
    karambit: {
      id: "karambit",
      meshUrl: "/assets/models/karambit.cvm",
      armsCtUrl: "/assets/models/karambit_ct.cvm",
      armsTUrl: "/assets/models/karambit_t.cvm",
      icon: "karambit",
      name: "★ KARAMBIT",
      mag: "∞",
      reserve: "",
      slot: 3,
      svgW: 54,
      svgH: 24,
      fovBias: 0,
    },
    knife: {
      id: "knife",
      meshCtUrl: "/assets/models/knife_ct.cvm",
      meshTUrl: "/assets/models/knife_t.cvm",
      armsCtUrl: "/assets/models/knife_ct_ct.cvm",
      armsTUrl: "/assets/models/knife_t_t.cvm",
      icon: "knife",
      iconT: "knife_t",
      name: "KNIFE",
      mag: "∞",
      reserve: "",
      slot: 3,
      svgW: 60,
      svgH: 24,
      fovBias: 0,
    },
  };

  const SCENE_LIGHTS = {
    inferno: { sunDir: [-0.42, 0.78, 0.46], sunCol: [1.08, 1.00, 0.88], skyCol: [0.56, 0.62, 0.70], groundCol: [0.36, 0.32, 0.28] },
    mirage:  { sunDir: [-0.48, 0.78, 0.40], sunCol: [1.12, 1.04, 0.90], skyCol: [0.58, 0.64, 0.72], groundCol: [0.40, 0.35, 0.29] },
    dust2:   { sunDir: [ 0.36, 0.80, 0.48], sunCol: [1.14, 1.06, 0.94], skyCol: [0.58, 0.64, 0.72], groundCol: [0.40, 0.36, 0.30] },
    nuke:    { sunDir: [ 0.32, 0.82, 0.47], sunCol: [1.06, 1.08, 1.08], skyCol: [0.60, 0.67, 0.76], groundCol: [0.34, 0.37, 0.40] },
    cache:   { sunDir: [ 0.25, 0.84, 0.48], sunCol: [0.98, 1.01, 1.04], skyCol: [0.58, 0.61, 0.65], groundCol: [0.34, 0.35, 0.36] },
  };

  const TEXTURE_URLS = {
    ak47: "/assets/models/tex_ak47.webp",
    pist_deagle: "/assets/models/tex_pist_deagle.webp",
    karam: "/assets/models/tex_karam.webp",
    knife_ct: "/assets/models/tex_knife_ct.webp",
    knife_t: "/assets/models/tex_knife_t.webp",
    awp: "/assets/models/tex_awp.webp",
    scope_awp: "/assets/models/tex_scope_awp.webp",
    ct_arms_sas: "/assets/models/tex_ct_arms_sas.webp",
    ct_fbi_glove: "/assets/models/tex_ct_fbi_glove.webp",
    t_arms_phoenix: "/assets/models/tex_t_arms_phoenix.webp",
    t_glove_phoenix: "/assets/models/tex_t_glove_phoenix.webp",
  };

  // Real Source Engine normal & exponent textures extracted from pak01_dir.vpk
  const NORMAL_URLS = {
    ct_arms_sas: "/assets/models/nrm_ct_arms_sas.webp",
    ct_fbi_glove: "/assets/models/nrm_ct_fbi_glove.webp",
    t_arms_phoenix: "/assets/models/nrm_t_arms_phoenix.webp",
    t_glove_phoenix: "/assets/models/nrm_t_glove_phoenix.webp",
    scope_awp: "/assets/models/nrm_scope_awp.webp",
  };

  const EXP_URLS = {
    ak47: "/assets/models/exp_ak47.webp",
    awp: "/assets/models/exp_awp.webp",
    scope_awp: "/assets/models/exp_scope_awp.webp",
    pist_deagle: "/assets/models/exp_pist_deagle.webp",
    karam: "/assets/models/exp_karam.webp",
    knife_ct: "/assets/models/exp_knife_ct.webp",
    knife_t: "/assets/models/exp_knife_t.webp",
    ct_fbi_glove: "/assets/models/exp_ct_fbi_glove.webp",
    t_glove_phoenix: "/assets/models/exp_t_glove_phoenix.webp",
  };

  // Per-material parameters derived from CS:GO VMT definitions
  const MAT_PARAMS = {
    ak47:            { baseAlphaMask: 1, specBoost: 0.78, fallbackExp: 32, envTint: [0.18, 0.18, 0.20], phongTint: [1.0, 1.0, 1.0], nrmStr: 0.0, tint: 1.04 },
    awp:             { baseAlphaMask: 1, specBoost: 0.72, fallbackExp: 30, envTint: [0.14, 0.15, 0.14], phongTint: [1.0, 1.0, 1.0], nrmStr: 0.0, tint: 1.04 },
    scope_awp:       { baseAlphaMask: 1, specBoost: 1.45, fallbackExp: 180, envTint: [0.28, 0.38, 0.30], phongTint: [0.80, 1.0, 0.90], nrmStr: 0.95, tint: 1.04 },
    pist_deagle:     { baseAlphaMask: 1, specBoost: 1.05, fallbackExp: 44, envTint: [0.46, 0.46, 0.48], phongTint: [1.0, 1.0, 1.0], nrmStr: 0.0, tint: 1.05 },
    karam:           { baseAlphaMask: 1, specBoost: 1.15, fallbackExp: 48, envTint: [0.30, 0.30, 0.32], phongTint: [1.0, 1.0, 1.0], nrmStr: 0.0, tint: 1.05 },
    knife_ct:        { baseAlphaMask: 1, specBoost: 0.65, fallbackExp: 40, envTint: [0.20, 0.20, 0.22], phongTint: [1.0, 1.0, 1.0], nrmStr: 0.0, tint: 1.04 },
    knife_t:         { baseAlphaMask: 1, specBoost: 0.55, fallbackExp: 32, envTint: [0.16, 0.16, 0.18], phongTint: [1.0, 1.0, 1.0], nrmStr: 0.0, tint: 1.04 },
    ct_arms_sas:     { baseAlphaMask: 0, specBoost: 0.18, fallbackExp: 14, envTint: [0.01, 0.01, 0.01], phongTint: [1.0, 1.0, 1.0], nrmStr: 0.85, tint: 0.98 },
    ct_fbi_glove:    { baseAlphaMask: 0, specBoost: 0.34, fallbackExp: 22, envTint: [0.04, 0.04, 0.05], phongTint: [0.76, 0.84, 1.0], nrmStr: 0.90, tint: 0.98 },
    t_arms_phoenix:  { baseAlphaMask: 0, specBoost: 0.20, fallbackExp: 14, envTint: [0.01, 0.01, 0.01], phongTint: [1.0, 1.0, 1.0], nrmStr: 0.85, tint: 0.98 },
    t_glove_phoenix: { baseAlphaMask: 1, specBoost: 0.42, fallbackExp: 24, envTint: [0.04, 0.04, 0.05], phongTint: [0.76, 0.84, 1.0], nrmStr: 0.90, tint: 0.98 },
  };

  const ASPECT_MODES = {
    "16:9": { offW: 1920, offH: 1080, stretch: false, label: "1920×1080 · 16:9" },
    "16:10s": { offW: 1728, offH: 1080, stretch: true, label: "1680×1050 · 16:10" },
    "4:3s": { offW: 1440, offH: 1080, stretch: true, label: "1280×960 · 4:3" },
    "4:3b": { offW: 1440, offH: 1080, stretch: false, label: "1280×960 · 4:3 BB" },
  };

  // Genuine CS:GO Panorama vector SVGs & radar PNGs extracted from pak01_dir.vpk
  const HUD_ICON_URLS = {
    health: "/assets/hud/svg/health.svg",
    shield: "/assets/hud/svg/shield.svg",
    helmet: "/assets/hud/svg/helmet.svg",
    armor: "/assets/hud/svg/armor.svg",
    defuser: "/assets/hud/svg/defuser.svg",
    bullet: "/assets/hud/svg/bullet.svg",
    bullet_shell: "/assets/hud/svg/bullet_shell.svg",
    ct_logo: "/assets/hud/svg/ct_logo.svg",
    t_logo: "/assets/hud/svg/t_logo.svg",
    bomb_planted: "/assets/hud/svg/bomb_planted.svg",
    ak47: "/assets/hud/svg/ak47.svg",
    awp: "/assets/hud/svg/awp.svg",
    deagle: "/assets/hud/svg/deagle.svg",
    karambit: "/assets/hud/svg/karambit.svg",
    knife: "/assets/hud/svg/knife.svg",
    knife_t: "/assets/hud/svg/knife_t.svg",
    glock: "/assets/hud/svg/glock.svg",
    smoke: "/assets/hud/svg/smoke.svg",
    flash: "/assets/hud/svg/flash.svg",
    he: "/assets/hud/svg/he.svg",
    molly: "/assets/hud/svg/molly.svg",
    incgrenade: "/assets/hud/svg/incgrenade.svg",
    c4: "/assets/hud/svg/c4.svg",
    radar_player: "/assets/hud/radar_player.png",
    radar_ct: "/assets/hud/radar_ct.png",
    radar_t: "/assets/hud/radar_t.png",
    radar_enemy: "/assets/hud/radar_enemy.png",
    icon_defuser: "/assets/hud/icon_defuser.png",
  };

  const RADAR_URLS = {
    inferno: "/assets/scenes/csgo_radar_inferno.png",
    mirage: "/assets/scenes/csgo_radar_mirage.png",
    dust2: "/assets/scenes/csgo_radar_dust2.png",
    nuke: "/assets/scenes/csgo_radar_nuke.png",
    cache: "/assets/scenes/csgo_radar_cache.png",
  };

  // Exact CS:GO Panorama cl_hud_color 0..10 hex palette from csgostyles.css
  const HUD_PALETTE = [
    { fill: "#e8e8e8", bg: "#9e9e9e" }, // 0 Default
    { fill: "#ffffff", bg: "#b5b5b5" }, // 1 White
    { fill: "#96c8ff", bg: "#628ebd" }, // 2 Light Blue
    { fill: "#356eff", bg: "#2954bd" }, // 3 Blue
    { fill: "#c864ff", bg: "#9449bd" }, // 4 Purple
    { fill: "#ff2924", bg: "#b8211d" }, // 5 Red
    { fill: "#ff7124", bg: "#b8551d" }, // 6 Orange
    { fill: "#fff724", bg: "#b8b31d" }, // 7 Yellow
    { fill: "#3eff24", bg: "#2eb81d" }, // 8 Green
    { fill: "#24ff90", bg: "#1db86b" }, // 9 Aqua
    { fill: "#ff7999", bg: "#b8586f" }, // 10 Pink
  ];

  // Lightweight WebGL Viewmodel Engine rendering decoded Source Engine .cvm meshes
  class WebGLViewmodelRenderer {
    constructor(onReady) {
      this.canvas = document.createElement("canvas");
      this.canvas.width = 1280;
      this.canvas.height = 720;
      this.gl = this.canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true })
        || this.canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
      this.onReady = onReady;
      this.meshes = {};
      this.textures = {};
      this.normalTextures = {};
      this.expTextures = {};
      this._pendingFetches = new Set();
      if (this.gl) {
        this._initFallbackTextures();
        this._initShaders();
      }
    }

    _makeSolidTex(r, g, b, a) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, a]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tex;
    }

    _initFallbackTextures() {
      this._flatNormal = this._makeSolidTex(128, 128, 255, 255);
      this._neutralExp = this._makeSolidTex(64, 0, 255, 255);
    }

    _initShaders() {
      const gl = this.gl;
      const isGL2 = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
      const hasExtDeriv = !isGL2 && !!gl.getExtension("OES_standard_derivatives");
      const hasDeriv = isGL2 || hasExtDeriv;
      const vsSrc = isGL2 ? `#version 300 es
        in vec3 aPos;
        in vec3 aNorm;
        in vec2 aUv;
        uniform mat4 uProj;
        uniform mat4 uView;
        uniform float uMirrorX;
        out vec3 vNorm;
        out vec3 vViewPos;
        out vec2 vUv;
        void main() {
          vec4 vp = uView * vec4(aPos, 1.0);
          vp.x *= uMirrorX;
          vViewPos = vp.xyz;
          vec3 wn = mat3(uView) * aNorm;
          wn.x *= uMirrorX;
          vNorm = normalize(wn);
          vUv = aUv;
          gl_Position = uProj * vp;
        }
      ` : `
        attribute vec3 aPos;
        attribute vec3 aNorm;
        attribute vec2 aUv;
        uniform mat4 uProj;
        uniform mat4 uView;
        uniform float uMirrorX;
        varying vec3 vNorm;
        varying vec3 vViewPos;
        varying vec2 vUv;
        void main() {
          vec4 vp = uView * vec4(aPos, 1.0);
          vp.x *= uMirrorX;
          vViewPos = vp.xyz;
          vec3 wn = mat3(uView) * aNorm;
          wn.x *= uMirrorX;
          vNorm = normalize(wn);
          vUv = aUv;
          gl_Position = uProj * vp;
        }
      `;
      const fsHeader = isGL2
        ? "#version 300 es\n"
        : (hasExtDeriv ? "#extension GL_OES_standard_derivatives : enable\n" : "");
      const fsIn = isGL2 ? "in" : "varying";
      const fsOutDecl = isGL2 ? "out vec4 fragColor;\n" : "";
      const fsOutAssign = isGL2 ? "fragColor" : "gl_FragColor";
      const texFn = isGL2 ? "texture" : "texture2D";
      const perturbFn = hasDeriv ? `
        vec3 perturbNormal(vec3 N, vec3 vp, vec2 uv, vec3 mapN, float strength) {
          vec3 dp1 = dFdx(vp);
          vec3 dp2 = dFdy(vp);
          vec2 duv1 = dFdx(uv);
          vec2 duv2 = dFdy(uv);
          vec3 dp2perp = cross(dp2, N);
          vec3 dp1perp = cross(N, dp1);
          vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
          vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
          float maxLen = max(dot(T, T), dot(B, B));
          if (maxLen < 1e-8) return N;
          float invmax = inversesqrt(maxLen);
          vec3 mn = mapN * 2.0 - 1.0;
          mn.y = -mn.y; // DirectX normal map convention (Source Engine VTF)
          mn.xy *= strength;
          return normalize(mat3(T * invmax, B * invmax, N) * mn);
        }
      ` : `
        vec3 perturbNormal(vec3 N, vec3 vp, vec2 uv, vec3 mapN, float strength) { return N; }
      `;
      const fsSrc = `${fsHeader}
        precision highp float;
        uniform sampler2D uTex;
        uniform sampler2D uNormalTex;
        uniform sampler2D uExpTex;
        uniform float uHasNormal;
        uniform float uHasExp;
        uniform float uUseBaseAlphaMask;
        uniform float uSpecBoost;
        uniform float uFallbackExp;
        uniform float uNormalStrength;
        uniform float uTint;
        uniform vec3 uEnvTint;
        uniform vec3 uPhongTint;
        uniform vec3 uSunDir;
        uniform vec3 uSunCol;
        uniform vec3 uSkyCol;
        uniform vec3 uGroundCol;
        ${fsIn} vec3 vNorm;
        ${fsIn} vec3 vViewPos;
        ${fsIn} vec2 vUv;
        ${fsOutDecl}
        ${perturbFn}
        void main() {
          vec4 tex = ${texFn}(uTex, vUv);
          vec3 baseCol = tex.rgb;
          vec3 N = normalize(vNorm);
          if (!gl_FrontFacing) N = -N;
          vec3 V = normalize(-vViewPos);

          if (uHasNormal > 0.5 && uNormalStrength > 0.01) {
            vec3 mapN = ${texFn}(uNormalTex, vUv).rgb;
            N = perturbNormal(N, vViewPos, vUv, mapN, uNormalStrength);
          }

          vec3 L1 = normalize(uSunDir);
          vec3 L2 = normalize(vec3(-uSunDir.x * 0.65, 0.30, 0.72));

          // Source Engine DX9 Half-Lambert + direct key sun preserving glove stitching & gun details
          float halfLamb = dot(N, L1) * 0.5 + 0.5;
          float diffSun = mix(max(dot(N, L1), 0.0), halfLamb * halfLamb, 0.58);
          float fillCam = max(dot(N, L2), 0.0) * 0.40;
          float hemi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
          float ao = mix(0.76, 1.0, smoothstep(-0.85, 0.45, N.y));

          vec3 amb = mix(uGroundCol, uSkyCol, hemi) * ao;
          vec3 diffuseLight = amb + uSunCol * (0.86 * diffSun) + uSkyCol * fillCam;

          // Packed Source map: R=Phong exponent, G=albedo tint mask, B=DXT5 specular alpha mask
          vec3 expSample = ${texFn}(uExpTex, vUv).rgb;
          float specMask = mix(1.0, expSample.b, uUseBaseAlphaMask * uHasExp);
          float shininess = mix(uFallbackExp, mix(6.0, 190.0, expSample.r), uHasExp);
          float albedoMask = mix(0.28, expSample.g, uHasExp);
          float roughNorm = clamp(shininess / 190.0, 0.0, 1.0);

          vec3 H1 = normalize(L1 + V);
          vec3 H2 = normalize(L2 + V);
          float NdotV = max(dot(N, V), 0.0);
          float fresnel = 0.06 + 0.94 * pow(1.0 - NdotV, 4.0);

          float specL1 = pow(max(dot(N, H1), 0.0), shininess) * uSpecBoost * (0.35 + 0.65 * roughNorm);
          float specL2 = pow(max(dot(N, H2), 0.0), max(8.0, shininess * 0.5)) * uSpecBoost * 0.25;
          vec3 specTint = mix(uPhongTint, baseCol * 1.45 + vec3(0.15), albedoMask * 0.55);
          vec3 specCol = (uSunCol * specL1 + uSkyCol * specL2) * specTint * specMask * (0.45 + 0.55 * fresnel);

          // Analytical per-map cubemap env reflection (makes Deagle chrome, Karambit edge & AWP glass pop)
          vec3 R = reflect(-V, N);
          float rHemi = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
          float rHoriz = pow(1.0 - abs(R.y), 3.0);
          vec3 envCol = mix(uGroundCol, uSkyCol, rHemi) + uSunCol * (0.28 * rHoriz);
          envCol += uSunCol * pow(max(dot(R, L1), 0.0), mix(10.0, 90.0, roughNorm)) * 0.72;
          vec3 envReflect = envCol * uEnvTint * specMask * (0.22 + 0.78 * fresnel);

          float edgeRim = pow(1.0 - NdotV, 5.5) * mix(0.025, 0.07, uUseBaseAlphaMask);
          vec3 lit = baseCol * diffuseLight + specCol + envReflect + (baseCol * 0.5 + uSkyCol * 0.5) * edgeRim;
          lit *= uTint;

          vec3 mapped = lit / (lit * 0.24 + vec3(0.82));
          ${fsOutAssign} = vec4(clamp(mapped, 0.0, 1.0), 1.0);
        }
      `;
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.error("CALIBRE shader compile error:", gl.getShaderInfoLog(s));
        }
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error("CALIBRE shader link error:", gl.getProgramInfoLog(prog));
      }
      this.prog = prog;
      this.loc = {
        aPos: gl.getAttribLocation(prog, "aPos"),
        aNorm: gl.getAttribLocation(prog, "aNorm"),
        aUv: gl.getAttribLocation(prog, "aUv"),
        uProj: gl.getUniformLocation(prog, "uProj"),
        uView: gl.getUniformLocation(prog, "uView"),
        uMirrorX: gl.getUniformLocation(prog, "uMirrorX"),
        uTex: gl.getUniformLocation(prog, "uTex"),
        uNormalTex: gl.getUniformLocation(prog, "uNormalTex"),
        uExpTex: gl.getUniformLocation(prog, "uExpTex"),
        uHasNormal: gl.getUniformLocation(prog, "uHasNormal"),
        uHasExp: gl.getUniformLocation(prog, "uHasExp"),
        uUseBaseAlphaMask: gl.getUniformLocation(prog, "uUseBaseAlphaMask"),
        uSpecBoost: gl.getUniformLocation(prog, "uSpecBoost"),
        uFallbackExp: gl.getUniformLocation(prog, "uFallbackExp"),
        uNormalStrength: gl.getUniformLocation(prog, "uNormalStrength"),
        uTint: gl.getUniformLocation(prog, "uTint"),
        uEnvTint: gl.getUniformLocation(prog, "uEnvTint"),
        uPhongTint: gl.getUniformLocation(prog, "uPhongTint"),
        uSunDir: gl.getUniformLocation(prog, "uSunDir"),
        uSunCol: gl.getUniformLocation(prog, "uSunCol"),
        uSkyCol: gl.getUniformLocation(prog, "uSkyCol"),
        uGroundCol: gl.getUniformLocation(prog, "uGroundCol"),
      };
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
    }

    _loadTexInto(cache, tag, key, url) {
      if (!url || cache[key] || this._pendingFetches.has(`${tag}_${key}`) || !this.gl) return;
      this._pendingFetches.add(`${tag}_${key}`);
      const img = new Image();
      img.onload = () => {
        const gl = this.gl;
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
        cache[key] = tex;
        this._pendingFetches.delete(`${tag}_${key}`);
        if (this.onReady) this.onReady();
      };
      img.onerror = () => {
        this._pendingFetches.delete(`${tag}_${key}`);
      };
      img.src = url;
    }

    _ensureTexture(key) {
      this._loadTexInto(this.textures, "tex", key, TEXTURE_URLS[key]);
      this._loadTexInto(this.normalTextures, "nrm", key, NORMAL_URLS[key]);
      this._loadTexInto(this.expTextures, "exp", key, EXP_URLS[key]);
    }

    ensureMesh(url) {
      if (this.meshes[url] || this._pendingFetches.has(url) || !this.gl) return;
      this._pendingFetches.add(url);
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((buf) => {
          const gl = this.gl;
          const dv = new DataView(buf);
          const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
          if (magic !== "CVM1") return;
          const numVerts = dv.getUint32(4, true);
          const numIndices = dv.getUint32(8, true);
          const numGroups = dv.getUint32(12, true);
          let off = 16;
          const groups = [];
          const dec = new TextDecoder("ascii");
          for (let g = 0; g < numGroups; g++) {
            const tlen = dv.getUint32(off, true);
            const start = dv.getUint32(off + 4, true);
            const count = dv.getUint32(off + 8, true);
            off += 12;
            const texKey = dec.decode(new Uint8Array(buf, off, tlen));
            off += tlen;
            this._ensureTexture(texKey);
            groups.push({ texKey, start, count });
          }
          off = (off + 3) & ~3;
          const vertByteLen = numVerts * 32;
          const verts = new Float32Array(buf, off, numVerts * 8);
          const indices = new Uint16Array(buf, off + vertByteLen, numIndices);

          const vbo = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
          gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

          const ebo = gl.createBuffer();
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

          this.meshes[url] = { vbo, ebo, groups };
          this._pendingFetches.delete(url);
          if (this.onReady) this.onReady();
        })
        .catch(() => {
          this._pendingFetches.delete(url);
        });
    }

    _perspective(tanHalfY, aspect, near, far) {
      const f = 1.0 / tanHalfY;
      const nf = 1.0 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, (2 * far * near) * nf, 0,
      ]);
    }

    render(weaponCfg, team, offW, offH, opts) {
      const gl = this.gl;
      if (!gl || !this.prog) return false;
      const meshUrl = (team === "t" && weaponCfg.meshTUrl) ? weaponCfg.meshTUrl : (weaponCfg.meshCtUrl || weaponCfg.meshUrl);
      const armsUrl = team === "t" ? weaponCfg.armsTUrl : weaponCfg.armsCtUrl;
      this.ensureMesh(meshUrl);
      this.ensureMesh(armsUrl);

      const wMesh = this.meshes[meshUrl];
      const aMesh = this.meshes[armsUrl];
      if (!wMesh && !aMesh) return false;

      if (this.canvas.width !== offW || this.canvas.height !== offH) {
        this.canvas.width = offW;
        this.canvas.height = offH;
      }

      gl.viewport(0, 0, offW, offH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.prog);

      const fovRad = (opts.fov * Math.PI) / 180;
      const tanHalfY = Math.tan(fovRad / 2) * 0.75; // Exact Source Hor+ 4:3 ViewModel FOV
      const proj = this._perspective(tanHalfY, offW / offH, 0.5, 220.0);

      const sx = opts.ox + opts.bobX;
      const sy = opts.oy + opts.recoilY;
      const sz = opts.oz - opts.bobY + opts.recoilZ;
      const pitch = opts.recoilPitch || 0;
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      const view = new Float32Array([
        0, -sp, -cp, 0,
        -1, 0, 0, 0,
        0, cp, -sp, 0,
        sx, sz, -sy, 1,
      ]);

      const light = SCENE_LIGHTS[opts.scene] || SCENE_LIGHTS.inferno;
      gl.uniformMatrix4fv(this.loc.uProj, false, proj);
      gl.uniformMatrix4fv(this.loc.uView, false, view);
      gl.uniform1f(this.loc.uMirrorX, opts.rightHand ? 1.0 : -1.0);
      gl.uniform3fv(this.loc.uSunDir, light.sunDir);
      gl.uniform3fv(this.loc.uSunCol, light.sunCol);
      gl.uniform3fv(this.loc.uSkyCol, light.skyCol);
      gl.uniform3fv(this.loc.uGroundCol, light.groundCol);
      gl.disable(gl.CULL_FACE);
      // Source Engine .cvm triangles use CW winding; X-mirroring flips CW -> CCW.
      // Sync frontFace so gl_FrontFacing stays true on outer surfaces for both hands.
      gl.frontFace(opts.rightHand ? gl.CW : gl.CCW);

      const drawObj = (mesh) => {
        if (!mesh) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ebo);
        gl.enableVertexAttribArray(this.loc.aPos);
        gl.enableVertexAttribArray(this.loc.aNorm);
        gl.enableVertexAttribArray(this.loc.aUv);
        gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 32, 0);
        gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 32, 12);
        gl.vertexAttribPointer(this.loc.aUv, 2, gl.FLOAT, false, 32, 24);
        for (const grp of mesh.groups) {
          const tex = this.textures[grp.texKey];
          if (!tex) continue;
          const mp = MAT_PARAMS[grp.texKey] || MAT_PARAMS.ak47;
          const nTex = this.normalTextures[grp.texKey];
          const eTex = this.expTextures[grp.texKey];

          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.uniform1i(this.loc.uTex, 0);

          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, nTex || this._flatNormal);
          gl.uniform1i(this.loc.uNormalTex, 1);
          gl.uniform1f(this.loc.uHasNormal, nTex ? 1.0 : 0.0);

          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, eTex || this._neutralExp);
          gl.uniform1i(this.loc.uExpTex, 2);
          gl.uniform1f(this.loc.uHasExp, eTex ? 1.0 : 0.0);

          gl.uniform1f(this.loc.uUseBaseAlphaMask, mp.baseAlphaMask ? 1.0 : 0.0);
          gl.uniform1f(this.loc.uSpecBoost, mp.specBoost);
          gl.uniform1f(this.loc.uFallbackExp, mp.fallbackExp);
          gl.uniform1f(this.loc.uNormalStrength, mp.nrmStr);
          gl.uniform1f(this.loc.uTint, mp.tint);
          gl.uniform3fv(this.loc.uEnvTint, mp.envTint);
          gl.uniform3fv(this.loc.uPhongTint, mp.phongTint);

          gl.drawElements(gl.TRIANGLES, grp.count, gl.UNSIGNED_SHORT, grp.start * 2);
        }
      };

      drawObj(wMesh);
      drawObj(aMesh);
      return true;
    }
  }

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
      this.team = options.team || "ct";
      this.bobActive = false;
      this.firing = false;
      this.showSafezone = false;
      this._bobPhase = 0;
      this._recoilAmt = 0;
      this._rafId = null;

      this._glRenderer = new WebGLViewmodelRenderer(() => this.render());

      this._imgs = {};
      Object.entries(VM_SCENES).forEach(([k, url]) => this._loadImg(`scene_${k}`, url));
      Object.entries(RADAR_URLS).forEach(([k, url]) => this._loadImg(`radar_${k}`, url));
      Object.entries(HUD_ICON_URLS).forEach(([k, url]) => this._loadImg(`hud_${k}`, url));

      if (typeof ResizeObserver !== "undefined" && this.canvas) {
        this._ro = new ResizeObserver(() => this.render());
        this._ro.observe(this.canvas);
      }
      // Pre-fetch default weapon + CT/T arms cleanly
      this._tintedCache = new Map();
      this._glRenderer.ensureMesh(WEAPONS.ak47.meshUrl);
      this._glRenderer.ensureMesh(WEAPONS.ak47.armsCtUrl);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          this._tintedCache.clear();
          this.render();
        });
      }
    }

    _loadImg(key, url) {
      const img = new Image();
      img.onload = () => this.render();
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
      if (WEAPONS[weapon]) {
        this.weapon = weapon;
        const cfg = WEAPONS[weapon];
        const mUrl = (this.team === "t" && cfg.meshTUrl) ? cfg.meshTUrl : (cfg.meshCtUrl || cfg.meshUrl);
        this._glRenderer.ensureMesh(mUrl);
        this._glRenderer.ensureMesh(this.team === "t" ? cfg.armsTUrl : cfg.armsCtUrl);
        this.render();
      }
    }

    setTeam(team) {
      this.team = team === "t" ? "t" : "ct";
      const cfg = WEAPONS[this.weapon] || WEAPONS.ak47;
      const mUrl = (this.team === "t" && cfg.meshTUrl) ? cfg.meshTUrl : (cfg.meshCtUrl || cfg.meshUrl);
      this._glRenderer.ensureMesh(mUrl);
      this._glRenderer.ensureMesh(this.team === "t" ? cfg.armsTUrl : cfg.armsCtUrl);
      this.render();
    }

    setSafezoneGuide(on) {
      this.showSafezone = Boolean(on);
      this.render();
    }

    _ensureLoop() {
      if (this._rafId) return;
      let last = performance.now();
      const step = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (this.bobActive) {
          const spd = Math.max(0.4, parseFloat(this.cvars.cl_viewmodel_shift_left_amt || "0.5"));
          this._bobPhase += dt * (5.2 + spd * 1.4);
        } else {
          this._bobPhase = 0;
        }
        const targetRecoil = this.firing ? (this.weapon === "karambit" ? 0.85 : 1.0) : 0;
        this._recoilAmt += (targetRecoil - this._recoilAmt) * Math.min(1, dt * (this.firing ? 24 : 11));
        this.render();
        if (this.bobActive || this.firing || this._recoilAmt > 0.01) {
          this._rafId = requestAnimationFrame(step);
        } else {
          this._recoilAmt = 0;
          this._rafId = null;
          this.render();
        }
      };
      this._rafId = requestAnimationFrame(step);
    }

    setBob(active) {
      this.bobActive = Boolean(active);
      if (this.bobActive) this._ensureLoop();
      else {
        this._bobPhase = 0;
        this.render();
      }
    }

    setBobSim(active) {
      this.setBob(active);
    }

    setFireSim(active) {
      this.firing = Boolean(active);
      if (this.firing) this._ensureLoop();
    }

    updateCvars(cvars) {
      this.cvars = cvars || {};
      this.render();
    }

    setState(cvars) {
      this.updateCvars(cvars);
    }

    _hudColor() {
      const idx = Math.max(0, Math.min(10, parseInt(this.cvars.cl_hud_color ?? "0", 10) || 0));
      return HUD_PALETTE[idx];
    }

    _parseHexRgb(color) {
      if (!color || color[0] !== "#") return [232, 232, 232];
      const h = color.length === 4
        ? color[1] + color[1] + color[2] + color[2] + color[3] + color[3]
        : color.slice(1, 7);
      const n = parseInt(h, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    _getTintedCanvas(key, tw, th, color, mode) {
      const img = this._imgs[`hud_${key}`];
      if (!img || !img.complete || !img.naturalWidth) return null;
      const ck = `${key}|${color}|${mode}|${tw}x${th}`;
      const cached = this._tintedCache && this._tintedCache.get(ck);
      if (cached) return cached;

      const cv = document.createElement("canvas");
      cv.width = tw;
      cv.height = th;
      const tctx = cv.getContext("2d");
      tctx.drawImage(img, 0, 0, tw, th);

      if (mode === "glass") {
        const [cr, cg, cb] = this._parseHexRgb(color);
        const idata = tctx.getImageData(0, 0, tw, th);
        const d = idata.data;
        for (let i = 0; i < d.length; i += 4) {
          const a = d[i + 3];
          if (a === 0) continue;
          const lum = d[i];
          d[i] = cr;
          d[i + 1] = cg;
          d[i + 2] = cb;
          d[i + 3] = lum > 205 ? a : Math.round(a * 0.44);
        }
        tctx.putImageData(idata, 0, 0);
      } else if (color && color.toLowerCase() !== "#ffffff") {
        tctx.globalCompositeOperation = mode === "multiply" ? "multiply" : "source-in";
        tctx.fillStyle = color;
        tctx.fillRect(0, 0, tw, th);
        if (mode === "multiply") {
          tctx.globalCompositeOperation = "destination-in";
          tctx.drawImage(img, 0, 0, tw, th);
        }
        tctx.globalCompositeOperation = "source-over";
      }

      if (this._tintedCache) {
        if (this._tintedCache.size > 160) this._tintedCache.clear();
        this._tintedCache.set(ck, cv);
      }
      return cv;
    }

    _drawHudTintedIcon(ctx, key, x, y, w, h, color, mode = "solid") {
      const tw = Math.max(4, Math.round(w * 2));
      const th = Math.max(4, Math.round(h * 2));
      const cv = this._getTintedCanvas(key, tw, th, color || "#ffffff", mode);
      if (cv) ctx.drawImage(cv, x, y, w, h);
    }

    _drawSvgByHeight(ctx, key, anchorX, y, targetH, color, mode = "solid", alignRight = true, rotateRad = 0) {
      const img = this._imgs[`hud_${key}`];
      if (!img || !img.complete || !img.naturalWidth || !img.naturalHeight) return 0;
      const ratio = img.naturalWidth / img.naturalHeight;
      const w = targetH * ratio;
      const tw = Math.max(4, Math.round(w * 2));
      const th = Math.max(4, Math.round(targetH * 2));
      const cv = this._getTintedCanvas(key, tw, th, color || "#ffffff", mode);
      if (!cv) return w;
      const drawX = alignRight ? anchorX - w : anchorX;
      if (rotateRad) {
        ctx.save();
        ctx.translate(drawX + w / 2, y + targetH / 2);
        ctx.rotate(rotateRad);
        ctx.drawImage(cv, -w / 2, -targetH / 2, w, targetH);
        ctx.restore();
      } else {
        ctx.drawImage(cv, drawX, y, w, targetH);
      }
      return w;
    }

    _drawSceneIntoBuffer(ctx, offW, offH, fullW) {
      const bg = this._imgs[`scene_${this.scene}`];
      if (bg && bg.complete && bg.naturalWidth > 0) {
        const scale = Math.max(fullW / bg.naturalWidth, offH / bg.naturalHeight);
        const dw = bg.naturalWidth * scale;
        const dh = bg.naturalHeight * scale;
        ctx.drawImage(bg, (offW - dw) / 2, (offH - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = "#171c22";
        ctx.fillRect(0, 0, offW, offH);
      }
    }

    _resolveEffectiveViewmodel() {
      const preset = parseInt(this.cvars.viewmodel_presetpos ?? "0", 10);
      if (preset === 1) return { fov: 60, ox: 1.0, oy: 1.0, oz: -1.0, preset }; // Desktop
      if (preset === 2) return { fov: 54, ox: 0.0, oy: 0.0, oz: 0.0, preset };  // Couch
      if (preset === 3) return { fov: 68, ox: 2.5, oy: 0.0, oz: -1.5, preset }; // Classic
      return {
        fov: Math.max(54, Math.min(68, parseFloat(this.cvars.viewmodel_fov ?? "68"))),
        ox: Math.max(-2.5, Math.min(2.5, parseFloat(this.cvars.viewmodel_offset_x ?? "2.5"))),
        oy: Math.max(-2.0, Math.min(2.0, parseFloat(this.cvars.viewmodel_offset_y ?? "0.0"))),
        oz: Math.max(-2.0, Math.min(2.0, parseFloat(this.cvars.viewmodel_offset_z ?? "-1.5"))),
        preset: 0,
      };
    }

    _drawLiveViewmodel(ctx, offW, offH) {
      const vmCfg = WEAPONS[this.weapon] || WEAPONS.ak47;
      const vm = this._resolveEffectiveViewmodel();
      const rightHand = parseInt(this.cvars.cl_righthand ?? "1", 10) !== 0;

      const bobLower = Math.max(5, Math.min(21, parseFloat(this.cvars.cl_bob_lower_amt ?? "5")));
      const bobLat = Math.max(0.1, Math.min(2.0, parseFloat(this.cvars.cl_bobamt_lat ?? "0.1")));
      const bobVert = Math.max(0.1, Math.min(2.0, parseFloat(this.cvars.cl_bobamt_vert ?? "0.1")));
      const shiftL = Math.max(0.5, Math.min(2.0, parseFloat(this.cvars.cl_viewmodel_shift_left_amt ?? "0.5")));
      const shiftR = Math.max(0.25, Math.min(2.0, parseFloat(this.cvars.cl_viewmodel_shift_right_amt ?? "0.25")));
      const bobPull = this.bobActive ? ((bobLower - 5) / 16.0) * 1.45 : 0;
      const shiftScale = 0.72 + ((shiftL + shiftR) * 0.25);
      const bobX = this.bobActive ? Math.sin(this._bobPhase) * (0.04 + bobLat * 0.62) * shiftScale : 0;
      const bobY = this.bobActive
        ? Math.abs(Math.cos(this._bobPhase)) * (0.04 + bobVert * 0.56) + ((bobLower - 5) / 16.0) * 0.58
        : 0;

      const recoilY = -bobPull + this._recoilAmt * (this.weapon === "karambit" ? 1.8 : -0.95);
      const recoilZ = this._recoilAmt * (this.weapon === "karambit" ? 0.35 : 0.25);
      const recoilPitch = this._recoilAmt * (this.weapon === "karambit" ? -0.09 : 0.055);

      const rendered = this._glRenderer.render(vmCfg, this.team, offW, offH, {
        fov: vm.fov,
        ox: vm.ox,
        oy: vm.oy,
        oz: vm.oz,
        rightHand,
        scene: this.scene,
        bobX,
        bobY,
        recoilY,
        recoilZ,
        recoilPitch,
      });

      if (rendered) {
        ctx.drawImage(this._glRenderer.canvas, 0, 0, offW, offH);
      }
      return vmCfg;
    }

    _drawRealRadar(ctx, hudColor, bgAlpha, sx, sy, radarSize) {
      const cx = sx + radarSize / 2;
      const cy = sy + radarSize / 2;
      const radarZoom = Math.max(0.25, Math.min(1.0, parseFloat(this.cvars.cl_radar_scale ?? "0.4")));
      const centered = parseInt(this.cvars.cl_radar_always_centered ?? "0", 10) !== 0;
      const rotate = parseInt(this.cvars.cl_radar_rotate ?? "1", 10) !== 0;
      const iconScale = Math.max(0.5, Math.min(1.25, parseFloat(this.cvars.cl_radar_icon_scale_min ?? "0.7")));

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radarSize / 2, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = `rgba(11, 15, 20, ${Math.max(0.45, 0.55 + bgAlpha * 0.4)})`;
      ctx.fillRect(sx, sy, radarSize, radarSize);

      const radarImg = this._imgs[`radar_${this.scene}`] || this._imgs.radar_inferno;
      if (radarImg && radarImg.complete && radarImg.naturalWidth > 0) {
        ctx.save();
        ctx.translate(cx, cy);
        if (rotate) ctx.rotate(-0.18);
        const imgScale = 1.0 + (radarZoom - 0.25) * 1.45;
        const dw = radarSize * imgScale;
        const dh = radarSize * imgScale;
        const shiftX = centered ? -dw * 0.08 : 0;
        const shiftY = centered ? -dh * 0.07 : 0;
        ctx.globalAlpha = 0.94;
        ctx.drawImage(radarImg, -dw / 2 + shiftX, -dh / 2 + shiftY, dw, dh);
        ctx.restore();
      }

      const grad = ctx.createRadialGradient(cx, cy, radarSize * 0.34, cx, cy, radarSize * 0.51);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(5,7,10,0.62)");
      ctx.fillStyle = grad;
      ctx.fillRect(sx, sy, radarSize, radarSize);

      // Exact CS:GO Radar teammates & local player FOV cone
      const dotR = Math.max(2.2, 2.7 * (0.65 + iconScale * 0.4));
      [
        { dx: -0.18, dy: -0.16, col: "#4cc9f0" },
        { dx: 0.22, dy: -0.10, col: "#f7c948" },
        { dx: 0.14, dy: 0.24, col: "#56e39f" },
      ].forEach((m) => {
        const mx = cx + m.dx * radarSize;
        const my = cy + m.dy * radarSize;
        ctx.fillStyle = "rgba(0,0,0,0.72)";
        ctx.beginPath();
        ctx.arc(mx, my, dotR + 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = m.col;
        ctx.beginPath();
        ctx.arc(mx, my, dotR, 0, Math.PI * 2);
        ctx.fill();
      });

      const ex = cx - 0.04 * radarSize;
      const ey = cy - 0.28 * radarSize;
      ctx.fillStyle = "rgba(0,0,0,0.75)";
      ctx.beginPath();
      ctx.arc(ex, ey, dotR + 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#eb3b3b";
      ctx.beginPath();
      ctx.arc(ex, ey, dotR, 0, Math.PI * 2);
      ctx.fill();

      const px = cx + radarSize * 0.04;
      const py = cy + radarSize * 0.08;
      ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - radarSize * 0.18, py - radarSize * 0.30);
      ctx.lineTo(px + radarSize * 0.18, py - radarSize * 0.30);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(0,0,0,0.8)";
      ctx.beginPath();
      ctx.arc(px, py, dotR + 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px, py, dotR + 0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Exact hudradar.css rim
      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(cx, cy, radarSize / 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = "500 9.5px 'Stratum2', 'Segoe UI', sans-serif";
      ctx.fillStyle = "rgba(244, 247, 250, 0.94)";
      ctx.shadowColor = "rgba(0,0,0,0.9)";
      ctx.shadowBlur = 2;
      ctx.textAlign = "left";
      const callout = {
        dust2: "A Long",
        nuke: "Outside",
        mirage: "A Site",
        cache: "Mid",
        inferno: "Banana",
      }[this.scene] || "Mid";
      ctx.fillText(callout, sx + 8, sy + radarSize + 13);
      ctx.shadowBlur = 0;

      // Authentic bomb under radar indicator
      if (parseInt(this.cvars.cl_hud_bomb_under_radar ?? "1", 10) !== 0 && this.team === "t") {
        this._drawSvgByHeight(ctx, "c4", sx + 10, sy + radarSize + 18, 17, "#ff3b42", "solid", false);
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

      const sx = Math.round(((1 - safeX) * offW) / 2) + 10;
      const sy = Math.round(((1 - safeY) * offH) / 2) + 8;

      if (this.showSafezone) {
        ctx.save();
        ctx.strokeStyle = "rgba(76, 163, 255, 0.55)";
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1;
        ctx.strokeRect(sx - 4, sy - 4, offW - (sx - 4) * 2, offH - (sy - 4) * 2);
        ctx.restore();
      }

      // 1. REAL CS:GO RADAR (HudRadar)
      const radarSize = Math.round(98 * radarSizeCvar * (0.72 + hudScale * 0.28));
      this._drawRealRadar(ctx, hudColor, bgAlpha, sx, sy, radarSize);

      // 2. MONEY WIDGET (HudMoney)
      const moneyY = sy + radarSize + (this.team === "t" && parseInt(this.cvars.cl_hud_bomb_under_radar ?? "1", 10) !== 0 ? 40 : 22);
      const mGrad = ctx.createLinearGradient(sx, 0, sx + 96 * hudScale, 0);
      mGrad.addColorStop(0, `rgba(0, 0, 0, ${0.26 + bgAlpha * 0.52})`);
      mGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = mGrad;
      ctx.fillRect(sx, moneyY, Math.round(96 * hudScale), Math.round(22 * hudScale));
      ctx.textAlign = "left";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 2.5;
      ctx.font = `700 ${Math.round(15 * hudScale)}px 'Stratum2', 'Segoe UI', sans-serif`;
      ctx.fillStyle = hudColor.fill;
      ctx.fillText("$4750", sx + 8, moneyY + Math.round(16 * hudScale));
      ctx.shadowBlur = 0;

      // 3. TEAM COUNTER & ROUND TIMER (HudTeamCounter)
      const pcY = playercountBottom ? offH - sy - Math.round(30 * hudScale) : sy;
      ctx.textAlign = "center";
      if (showNumericAlive) {
        const bw = 42 * hudScale;
        const bh = 28 * hudScale;
        const cxMid = offW / 2;
        ctx.fillStyle = `rgba(12, 20, 32, ${0.38 + bgAlpha * 0.42})`;
        ctx.fillRect(cxMid - bw - 24, pcY, bw, bh);
        ctx.fillStyle = `rgba(28, 22, 12, ${0.38 + bgAlpha * 0.42})`;
        ctx.fillRect(cxMid + 24, pcY, bw, bh);
        ctx.fillStyle = `rgba(5, 8, 12, ${0.52 + bgAlpha * 0.36})`;
        ctx.fillRect(cxMid - 23, pcY, 46, bh);

        // CT / T Faction emblems symmetric
        this._drawSvgByHeight(ctx, "ct_logo", cxMid - 24 - bw * 0.65, pcY + 6 * hudScale, 12 * hudScale, "#92c5ff", "solid", true);
        this._drawSvgByHeight(ctx, "t_logo", cxMid + 24 + bw * 0.65, pcY + 6 * hudScale, 12 * hudScale, "#f2be72", "solid", false);

        ctx.shadowColor = "rgba(0,0,0,0.8)";
        ctx.shadowBlur = 2;
        ctx.font = `700 ${Math.round(17 * hudScale)}px 'Stratum2Mono', 'Stratum2', sans-serif`;
        ctx.fillStyle = "#92c5ff";
        ctx.fillText("5", cxMid - 24 - bw * 0.30, pcY + bh * 0.72);
        ctx.fillStyle = "#f2be72";
        ctx.fillText("5", cxMid + 24 + bw * 0.30, pcY + bh * 0.72);

        ctx.font = `700 ${Math.round(13.5 * hudScale)}px 'Stratum2Mono', 'Stratum2', sans-serif`;
        ctx.fillStyle = "#f4f7fb";
        ctx.fillText("1:44", cxMid, pcY + 13 * hudScale);
        ctx.font = `700 ${Math.round(9.5 * hudScale)}px 'Stratum2Mono', 'Stratum2', sans-serif`;
        ctx.fillStyle = "rgba(255,255,255,0.72)";
        ctx.fillText("11 : 9", cxMid, pcY + 24 * hudScale);
        ctx.shadowBlur = 0;
      } else {
        const slot = 18 * hudScale;
        ctx.fillStyle = `rgba(10, 14, 20, ${0.42 + bgAlpha * 0.45})`;
        ctx.fillRect(offW / 2 - 23, pcY, 46, 26 * hudScale);
        ctx.font = `700 ${Math.round(12.5 * hudScale)}px 'Stratum2Mono', 'Stratum2', sans-serif`;
        ctx.fillStyle = "#f4f7fb";
        ctx.fillText("1:44", offW / 2, pcY + 12.5 * hudScale);
        ctx.font = `700 ${Math.round(8.5 * hudScale)}px 'Stratum2Mono', 'Stratum2', sans-serif`;
        ctx.fillStyle = "rgba(255,255,255,0.70)";
        ctx.fillText("11 : 9", offW / 2, pcY + 23 * hudScale);
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = `rgba(74, 138, 214, ${0.32 + bgAlpha * 0.38})`;
          ctx.fillRect(offW / 2 - 27 - (i + 1) * (slot + 2), pcY, slot, slot * 1.15);
          ctx.fillStyle = `rgba(218, 152, 64, ${0.32 + bgAlpha * 0.38})`;
          ctx.fillRect(offW / 2 + 27 + i * (slot + 2), pcY, slot, slot * 1.15);
          this._drawHudTintedIcon(ctx, "ct_logo", offW / 2 - 27 - (i + 1) * (slot + 2) + 3, pcY + 4, slot - 6, slot - 6, "#b9dbff", "solid");
          this._drawHudTintedIcon(ctx, "t_logo", offW / 2 + 27 + i * (slot + 2) + 3, pcY + 4, slot - 6, slot - 6, "#ffe0ad", "solid");
        }
      }

      // 4. HEALTH & ARMOR (HudHealthArmor — authentic 28px height, Stratum2 Bold, translucent glass core)
      const panelH = Math.round(28 * hudScale);
      const hy = offH - sy - panelH;
      const healthW = Math.round(166 * hudScale);
      const gradL = ctx.createLinearGradient(sx, 0, sx + healthW, 0);
      gradL.addColorStop(0, "rgba(0, 0, 0, 0)");
      gradL.addColorStop(0.10, `rgba(0, 0, 0, ${0.34 + bgAlpha * 0.46})`);
      gradL.addColorStop(0.62, `rgba(0, 0, 0, ${0.34 + bgAlpha * 0.46})`);
      gradL.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = gradL;
      ctx.fillRect(sx, hy, healthW, panelH);

      const icSize = Math.round(13.5 * hudScale);
      const haFont = `700 ${Math.round(21.5 * hudScale)}px 'Stratum2', 'Stratum2Mono', sans-serif`;
      this._drawHudTintedIcon(ctx, "health", sx + 10 * hudScale, hy + (panelH - icSize) / 2 - 1, icSize, icSize, hudColor.fill, "glass");
      ctx.font = haFont;
      ctx.fillStyle = hudColor.fill;
      ctx.textAlign = "left";
      ctx.shadowColor = "rgba(0,0,0,0.88)";
      ctx.shadowBlur = 2.5;
      ctx.fillText("100", sx + (14 + 13.5) * hudScale, hy + panelH * 0.72);
      if (showHealthBar) {
        ctx.shadowBlur = 0;
        const barW = Math.round(48 * hudScale);
        ctx.fillStyle = "rgba(102, 102, 102, 0.55)";
        ctx.fillRect(sx + 10 * hudScale, hy + panelH - 3.5 * hudScale, barW, 2.2 * hudScale);
        ctx.fillStyle = hudColor.fill;
        ctx.fillRect(sx + 10 * hudScale, hy + panelH - 3.5 * hudScale, barW, 2.2 * hudScale);
      }

      const armX = sx + Math.round(80 * hudScale);
      ctx.shadowBlur = 0;
      this._drawHudTintedIcon(ctx, "shield", armX, hy + (panelH - icSize) / 2 - 1, icSize, icSize, hudColor.fill, "glass");
      ctx.shadowColor = "rgba(0,0,0,0.88)";
      ctx.shadowBlur = 2.5;
      ctx.fillText("100", armX + icSize + 4 * hudScale, hy + panelH * 0.72);
      ctx.shadowBlur = 0;

      // 5. WEAPON PANEL & RIGHT-SIDE LOADOUT (HudWeaponPanel + HudWeaponSelection)
      const ammoW = Math.round(142 * hudScale);
      const ax = offW - sx - ammoW;
      const gradR = ctx.createLinearGradient(ax, 0, ax + ammoW, 0);
      gradR.addColorStop(0, "rgba(0, 0, 0, 0)");
      gradR.addColorStop(0.38, `rgba(0, 0, 0, ${0.34 + bgAlpha * 0.46})`);
      gradR.addColorStop(0.90, `rgba(0, 0, 0, ${0.34 + bgAlpha * 0.46})`);
      gradR.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = gradR;
      ctx.fillRect(ax, hy, ammoW, panelH);

      ctx.textAlign = "right";
      ctx.shadowColor = "rgba(0,0,0,0.88)";
      ctx.shadowBlur = 2.5;
      ctx.font = `700 ${Math.round(22 * hudScale)}px 'Stratum2', 'Stratum2Mono', sans-serif`;
      ctx.fillStyle = hudColor.fill;
      const rightEdge = offW - sx - 8 * hudScale;
      if (vmCfg.reserve) {
        ctx.fillText(vmCfg.mag, rightEdge - 32 * hudScale, hy + panelH * 0.72);
        ctx.font = `500 ${Math.round(11 * hudScale)}px 'Stratum2', 'Stratum2Mono', sans-serif`;
        ctx.fillStyle = hudColor.bg;
        ctx.fillText(`/ ${vmCfg.reserve}`, rightEdge, hy + panelH * 0.50);
        ctx.shadowBlur = 0;
        // Genuine Valve 5 slanted diagonal bullets neatly underneath / reserve
        for (let bi = 0; bi < 5; bi++) {
          this._drawHudTintedIcon(
            ctx,
            "bullet",
            rightEdge - 8 * hudScale - bi * (5 * hudScale),
            hy + panelH - 7.5 * hudScale,
            7.2 * hudScale,
            7.2 * hudScale,
            hudColor.bg,
            "multiply"
          );
        }
      } else {
        ctx.fillText(vmCfg.mag, rightEdge - 2 * hudScale, hy + panelH * 0.72);
        ctx.shadowBlur = 0;
      }

      // Vertical Loadout stack on right (cl_showloadout) + Tilted (+20deg) Grenade Row & CT Defuser above ammo
      if (showLoadout) {
        const utilY = hy - 23 * hudScale;
        let utilCursor = rightEdge;
        if (this.team === "ct") {
          const dw = this._drawSvgByHeight(ctx, "defuser", utilCursor, utilY - 1.5 * hudScale, 17 * hudScale, hudColor.fill, "solid", true);
          utilCursor -= dw + 10 * hudScale;
        } else {
          const cw = this._drawSvgByHeight(ctx, "c4", utilCursor, utilY - 1 * hudScale, 16 * hudScale, "#ff5b5b", "solid", true);
          utilCursor -= cw + 10 * hudScale;
        }
        const nades = this.team === "ct"
          ? ["smoke", "he", "flash", "incgrenade"]
          : ["smoke", "he", "flash", "molly"];
        nades.forEach((gk) => {
          const nw = this._drawSvgByHeight(ctx, gk, utilCursor, utilY, 17 * hudScale, "rgba(248, 250, 252, 0.94)", "solid", true, 0.349);
          utilCursor -= Math.max(nw, 9 * hudScale) + 7 * hudScale;
        });

        const primaryKey = this.weapon === "awp" ? "awp" : "ak47";
        const meleeKey = this.weapon === "knife" ? (this.team === "t" ? "knife_t" : "knife") : "karambit";
        const loadoutSlots = [
          { key: primaryKey, slot: 1, h: 19.0 },
          { key: "deagle",   slot: 2, h: 17.5 },
          { key: meleeKey,   slot: 3, h: 17.0 },
        ];
        const baseSlotY = hy - 29 * hudScale;
        loadoutSlots.forEach((s, i) => {
          const idxFromBottom = loadoutSlots.length - 1 - i;
          const slotH = 26 * hudScale;
          const slotY = baseSlotY - (idxFromBottom + 1) * (slotH + 2 * hudScale);
          const active = s.slot === vmCfg.slot;
          const bgW = 116 * hudScale;
          const bgSlot = ctx.createLinearGradient(offW - sx - bgW, 0, offW - sx, 0);
          bgSlot.addColorStop(0, "rgba(0,0,0,0)");
          bgSlot.addColorStop(0.55, active ? `rgba(0, 0, 0, ${0.36 + bgAlpha * 0.44})` : `rgba(0, 0, 0, ${0.12 + bgAlpha * 0.16})`);
          bgSlot.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = bgSlot;
          ctx.fillRect(offW - sx - bgW, slotY, bgW, slotH);

          if (active) {
            ctx.fillStyle = hudColor.fill;
            ctx.fillRect(offW - sx - 2.2 * hudScale, slotY + 2 * hudScale, 2.2 * hudScale, slotH - 4 * hudScale);
          }

          ctx.font = `700 ${Math.round(8.5 * hudScale)}px 'Stratum2', sans-serif`;
          ctx.textAlign = "right";
          ctx.fillStyle = active ? hudColor.fill : "rgba(255,255,255,0.68)";
          ctx.fillText(String(s.slot), rightEdge, slotY + 10 * hudScale);

          const iconH = s.h * hudScale;
          this._drawSvgByHeight(
            ctx,
            s.key,
            rightEdge - 10 * hudScale,
            slotY + (slotH - iconH) / 2,
            iconH,
            active ? hudColor.fill : "rgba(236, 242, 248, 0.72)",
            "solid",
            true
          );
        });
      }

      ctx.restore();
    }

    render() {
      const rect = this.canvas.getBoundingClientRect();
      if (rect && rect.width > 120) {
        const scale = Math.max(2, window.devicePixelRatio || 1);
        const tw = Math.min(1920, Math.max(1280, Math.round(rect.width * scale)));
        const th = Math.round((tw * 9) / 16);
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

      // 1-3: Render CS:GO map scene + real 3D WebGL viewmodel + Panorama HUD
      this._drawSceneIntoBuffer(octx, offW, offH, w);
      const vmCfg = this._drawLiveViewmodel(octx, offW, offH) || WEAPONS.ak47;
      this._drawHudOverlay(octx, offW, offH, vmCfg);

      // 4: Display Aspect / Stretch Blit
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
        ctx.strokeStyle = "rgba(255,255,255,0.14)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(barLeft + 1, 0);
        ctx.lineTo(barLeft + 1, h);
        ctx.moveTo(w - barLeft - 1, 0);
        ctx.lineTo(w - barLeft - 1, h);
        ctx.stroke();
      }

      // 5: Render crosshair crisp on final screen grid
      if (global.CalibreCrosshair && global.CalibreCrosshair.drawCrosshair) {
        const stretchX = mode.stretch ? w / offW : 1.0;
        global.CalibreCrosshair.drawCrosshair(ctx, Math.round(w / 2), Math.round(h / 2), this.cvars, {
          previewWidth: w,
          previewHeight: h,
          stretchX,
          weapon: this.weapon,
        });
      }
    }
  }

  global.CALIBRE_HUD_PALETTE = Object.fromEntries(HUD_PALETTE.map((c, i) => [String(i), c.fill]));
  global.ViewmodelStage = ViewmodelStage;
  global.CalibreViewmodelStage = ViewmodelStage;
})(window);
