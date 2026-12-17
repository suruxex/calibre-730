// Interactive ANSI Mechanical Keyboard, 5-Button Mouse & Buy-Bind / Alias Composer

(function () {
  const MAIN_ROWS = [
    [
      { id: "ESCAPE", lbl: "ESC", w: 38 },
      { id: "F1", lbl: "F1", w: 34 }, { id: "F2", lbl: "F2", w: 34 }, { id: "F3", lbl: "F3", w: 34 }, { id: "F4", lbl: "F4", w: 34 },
      { id: "F5", lbl: "F5", w: 34 }, { id: "F6", lbl: "F6", w: 34 }, { id: "F7", lbl: "F7", w: 34 }, { id: "F8", lbl: "F8", w: 34 },
      { id: "F9", lbl: "F9", w: 34 }, { id: "F10", lbl: "F10", w: 34 }, { id: "F11", lbl: "F11", w: 34 }, { id: "F12", lbl: "F12", w: 34 },
    ],
    [
      { id: "`", lbl: "~" }, { id: "1", lbl: "1" }, { id: "2", lbl: "2" }, { id: "3", lbl: "3" },
      { id: "4", lbl: "4" }, { id: "5", lbl: "5" }, { id: "6", lbl: "6" }, { id: "7", lbl: "7" },
      { id: "8", lbl: "8" }, { id: "9", lbl: "9" }, { id: "0", lbl: "0" }, { id: "-", lbl: "-" },
      { id: "=", lbl: "=" }, { id: "BACKSPACE", lbl: "BKSP", w: 62 },
    ],
    [
      { id: "TAB", lbl: "TAB", w: 50 }, { id: "q", lbl: "Q" }, { id: "w", lbl: "W" }, { id: "e", lbl: "E" },
      { id: "r", lbl: "R" }, { id: "t", lbl: "T" }, { id: "y", lbl: "Y" }, { id: "u", lbl: "U" },
      { id: "i", lbl: "I" }, { id: "o", lbl: "O" }, { id: "p", lbl: "P" }, { id: "[", lbl: "[" },
      { id: "]", lbl: "]" }, { id: "\\", lbl: "\\", w: 46 },
    ],
    [
      { id: "CAPSLOCK", lbl: "CAPS", w: 58 }, { id: "a", lbl: "A" }, { id: "s", lbl: "S" }, { id: "d", lbl: "D" },
      { id: "f", lbl: "F" }, { id: "g", lbl: "G" }, { id: "h", lbl: "H" }, { id: "j", lbl: "J" },
      { id: "k", lbl: "K" }, { id: "l", lbl: "L" }, { id: ";", lbl: ";" }, { id: "'", lbl: "'" },
      { id: "ENTER", lbl: "ENTER", w: 72 },
    ],
    [
      { id: "SHIFT", lbl: "SHIFT", w: 72 }, { id: "z", lbl: "Z" }, { id: "x", lbl: "X" }, { id: "c", lbl: "C" },
      { id: "v", lbl: "V" }, { id: "b", lbl: "B" }, { id: "n", lbl: "N" }, { id: "m", lbl: "M" },
      { id: ",", lbl: "," }, { id: ".", lbl: "." }, { id: "/", lbl: "/" }, { id: "RSHIFT", lbl: "RSHFT", w: 76 },
    ],
    [
      { id: "CTRL", lbl: "CTRL", w: 48 }, { id: "ALT", lbl: "ALT", w: 44 },
      { id: "SPACE", lbl: "SPACE", w: 222 },
      { id: "RALT", lbl: "RALT", w: 44 }, { id: "RCTRL", lbl: "RCTRL", w: 54 },
    ],
  ];

  const NUMPAD_ROWS = [
    [{ id: "kp_slash", lbl: "/" }, { id: "kp_multiply", lbl: "*" }, { id: "kp_minus", lbl: "-" }],
    [{ id: "kp_home", lbl: "7" }, { id: "kp_uparrow", lbl: "8" }, { id: "kp_pgup", lbl: "9" }],
    [{ id: "kp_leftarrow", lbl: "4" }, { id: "kp_5", lbl: "5" }, { id: "kp_rightarrow", lbl: "6" }],
    [{ id: "kp_end", lbl: "1" }, { id: "kp_downarrow", lbl: "2" }, { id: "kp_pgdn", lbl: "3" }],
    [{ id: "kp_ins", lbl: "0", w: 72 }, { id: "kp_del", lbl: "." }],
    [{ id: "kp_plus", lbl: "+", w: 52 }, { id: "kp_enter", lbl: "ENT", w: 54 }],
  ];

  const BUY_ITEMS = [
    { label: "AK-47 / M4", cmd: "buy ak47; buy m4a1;" },
    { label: "AWP", cmd: "buy awp;" },
    { label: "Deagle", cmd: "buy deagle;" },
    { label: "Galil/FAMAS", cmd: "buy galilar; buy famas;" },
    { label: "MP9/MAC10", cmd: "buy mp9; buy mac10;" },
    { label: "Kevlar", cmd: "buy vest;" },
    { label: "Kevlar+Helm", cmd: "buy vesthelm;" },
    { label: "Defuse Kit", cmd: "buy defuser;" },
    { label: "Smoke", cmd: "buy smokegrenade;" },
    { label: "Flashbang", cmd: "buy flashbang;" },
    { label: "HE Grenade", cmd: "buy hegrenade;" },
    { label: "Molotov", cmd: "buy molotov; buy incgrenade;" },
  ];

  const QUICK_BINDS = [
    { label: "+jump", cmd: "+jump" },
    { label: "drop", cmd: "drop" },
    { label: "Flash", cmd: "use weapon_flashbang" },
    { label: "Smoke", cmd: "use weapon_smokegrenade" },
    { label: "Molotov", cmd: "use weapon_molotov; use weapon_incgrenade" },
    { label: "Clear Decals", cmd: "r_cleardecals" },
    { label: "Radar Zoom", cmd: "toggle cl_radar_scale 0.40 0.85" },
    { label: "Voice", cmd: "+voicerecord" },
  ];

  const PRO_MACROS = [
    {
      id: "jumpthrow",
      defaultKey: "v",
      title_ru: "Jumpthrow (раскидки в прыжке)",
      title_en: "Jumpthrow Alias",
      desc_ru: "Гарантирует одинаковый тайминг отпускания смока в прыжке.",
      desc_en: "Frame-perfect grenade release at jump peak.",
      aliases: { "+jumpthrow": "+jump;-attack;-attack2", "-jumpthrow": "-jump" },
      bindCmd: "+jumpthrow",
    },
    {
      id: "crouchjump",
      defaultKey: "SPACE",
      title_ru: "Crouch-Jump (высокий прыжок)",
      title_en: "Crouch-Jump Alias",
      desc_ru: "Авто-присед на ящики (Mirage Window / Dust2 Xbox).",
      desc_en: "Automatic duck during jump for clean box ledges.",
      aliases: { "+cjump": "+jump; +duck", "-cjump": "-jump; -duck" },
      bindCmd: "+cjump",
    },
    {
      id: "clutch",
      defaultKey: "h",
      title_ru: "Clutch Mode (мут войса + очистка)",
      title_en: "Clutch Mode Toggle",
      desc_ru: "Одним нажатием глушит тиммейтов и стирает кровь/пули со стен.",
      desc_en: "Toggles teammate voice mute & clears blood/bullet decals.",
      aliases: {
        "clutch_on": "voice_enable 0; r_cleardecals; alias clutch clutch_off",
        "clutch_off": "voice_enable 1; alias clutch clutch_on",
        "clutch": "clutch_on",
      },
      bindCmd: "clutch",
    },
    {
      id: "quickswitch",
      defaultKey: "q",
      title_ru: "AWP Quick-Switch",
      title_en: "AWP Quick-Switch",
      desc_ru: "Быстрое снятие зума через нож с возвратом основного оружия.",
      desc_en: "Fast knife-to-primary swap to reset AWP scope immediately.",
      aliases: { "+knife": "slot3", "-knife": "lastinv" },
      bindCmd: "+knife",
    },
  ];

  function classifyCommand(cmd) {
    if (!cmd) return "";
    const low = cmd.toLowerCase();
    if (low.includes("grenade") || low.includes("flash") || low.includes("smoke") || low.includes("molotov") || low.includes("jumpthrow")) return "cat-nade";
    if (low.includes("buy ") || low.includes("buymenu") || low.includes("radar") || low.includes("showscores")) return "cat-buy";
    if (low.includes("forward") || low.includes("back") || low.includes("move") || low.includes("jump") || low.includes("duck") || low.includes("speed")) return "cat-move";
    if (low.includes("attack") || low.includes("reload") || low.includes("slot") || low.includes("lastinv") || low.includes("drop") || low.includes("knife")) return "cat-combat";
    if (low.includes("clutch") || low.includes("+")) return "cat-alias";
    return "cat-other";
  }

  function normalizeSourceKey(key) {
    if (!key) return "";
    const k = String(key).trim();
    const low = k.toLowerCase();
    const specials = {
      space: "SPACE", shift: "SHIFT", rshift: "RSHIFT",
      ctrl: "CTRL", rctrl: "RCTRL", alt: "ALT", ralt: "RALT",
      tab: "TAB", capslock: "CAPSLOCK", enter: "ENTER",
      escape: "ESCAPE", backspace: "BACKSPACE",
      ins: "INS", del: "DEL", home: "HOME", end: "END", pgup: "PGUP", pgdn: "PGDN",
      uparrow: "UPARROW", downarrow: "DOWNARROW", leftarrow: "LEFTARROW", rightarrow: "RIGHTARROW",
      mouse1: "MOUSE1", mouse2: "MOUSE2", mouse3: "MOUSE3", mouse4: "MOUSE4", mouse5: "MOUSE5",
      mwheelup: "MWHEELUP", mwheeldown: "MWHEELDOWN",
    };
    if (specials[low]) return specials[low];
    if (/^f\d+$/.test(low)) return low.toUpperCase();
    return low;
  }

  function mapBrowserKeyToSource(ev) {
    const code = ev.code;
    const codeMap = {
      Space: "SPACE", ShiftLeft: "SHIFT", ShiftRight: "RSHIFT",
      ControlLeft: "CTRL", ControlRight: "RCTRL", AltLeft: "ALT", AltRight: "RALT",
      Tab: "TAB", CapsLock: "CAPSLOCK", Enter: "ENTER", Escape: "ESCAPE", Backspace: "BACKSPACE",
      Insert: "INS", Delete: "DEL", Home: "HOME", End: "END", PageUp: "PGUP", PageDown: "PGDN",
      ArrowUp: "UPARROW", ArrowDown: "DOWNARROW", ArrowLeft: "LEFTARROW", ArrowRight: "RIGHTARROW",
      Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\",
      Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
      Numpad0: "kp_ins", Numpad1: "kp_end", Numpad2: "kp_downarrow", Numpad3: "kp_pgdn",
      Numpad4: "kp_leftarrow", Numpad5: "kp_5", Numpad6: "kp_rightarrow", Numpad7: "kp_home",
      Numpad8: "kp_uparrow", Numpad9: "kp_pgup", NumpadDecimal: "kp_del",
      NumpadDivide: "kp_slash", NumpadMultiply: "kp_multiply",
      NumpadSubtract: "kp_minus", NumpadAdd: "kp_plus", NumpadEnter: "kp_enter",
    };
    if (codeMap[code]) return codeMap[code];
    if (/^F\d+$/.test(code)) return code;
    if (/^Key([A-Z])$/.test(code)) return code.slice(3).toLowerCase();
    if (/^Digit(\d)$/.test(code)) return code.slice(5);
    return ev.key && ev.key.length === 1 ? normalizeSourceKey(ev.key) : null;
  }

  window.CalibreKeyMatrix = {
    MAIN_ROWS,
    NUMPAD_ROWS,
    BUY_ITEMS,
    QUICK_BINDS,
    PRO_MACROS,
    classifyCommand,
    mapBrowserKeyToSource,
    normalizeSourceKey,
  };
})();
