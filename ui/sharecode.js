// Client-side exact Valve Base-57 CSGO-XXXXX-... Crosshair Share Code encoder & decoder

(function () {
  const DICT = "ABCDEFGHJKLMNOPQRSTUVWXYZabcdefhijkmnopqrstuvwxyz23456789";
  const BASE = BigInt(DICT.length); // 57n
  const CODE_RE = new RegExp(`^CSGO-(?:[${DICT}]{5}-){4}[${DICT}]{5}$`);

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const toSigned = (b) => (b > 127 ? b - 256 : b);
  const fromSigned = (v) => ((v % 256) + 256) % 256;

  function decodeShareCode(code) {
    const clean = (code || "").trim();
    if (!CODE_RE.test(clean)) {
      throw new Error("Invalid share code format (CSGO-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX)");
    }
    const payload = clean.slice(5).replace(/-/g, "");
    let big = 0n;
    for (let i = payload.length - 1; i >= 0; i--) {
      big = big * BASE + BigInt(DICT.indexOf(payload[i]));
    }
    const raw = new Uint8Array(18);
    for (let i = 17; i >= 0; i--) {
      raw[i] = Number(big & 0xffn);
      big >>= 8n;
    }
    if (big !== 0n) throw new Error("Code overflow");

    let sum = 0;
    for (let i = 1; i < 18; i++) sum = (sum + raw[i]) & 0xff;
    if (sum !== raw[0]) throw new Error("Checksum mismatch");

    return {
      cl_crosshairgap: String(Number((toSigned(raw[2]) / 10).toFixed(1))),
      cl_crosshair_outlinethickness: String(Number((raw[3] / 2).toFixed(1))),
      cl_crosshaircolor_r: String(raw[4]),
      cl_crosshaircolor_g: String(raw[5]),
      cl_crosshaircolor_b: String(raw[6]),
      cl_crosshairalpha: String(raw[7]),
      cl_crosshair_dynamic_splitdist: String(raw[8]),
      cl_fixedcrosshairgap: String(Number((toSigned(raw[9]) / 10).toFixed(1))),
      cl_crosshaircolor: String(raw[10] & 0x07),
      cl_crosshair_drawoutline: raw[10] & 8 ? "1" : "0",
      cl_crosshair_dynamic_splitalpha_innermod: String(Number(((raw[10] >> 4) / 10).toFixed(1))),
      cl_crosshair_dynamic_splitalpha_outermod: String(Number(((raw[11] & 0x0f) / 10).toFixed(1))),
      cl_crosshair_dynamic_maxdist_splitratio: String(Number(((raw[11] >> 4) / 10).toFixed(1))),
      cl_crosshairthickness: String(Number((raw[12] / 10).toFixed(1))),
      cl_crosshairgap_useweaponvalue: raw[13] & 1 ? "1" : "0",
      cl_crosshairstyle: String((raw[13] & 0x0f) >> 1),
      cl_crosshairdot: (raw[13] >> 4) & 1 ? "1" : "0",
      cl_crosshairusealpha: (raw[13] >> 4) & 4 ? "1" : "0",
      cl_crosshair_t: (raw[13] >> 4) & 8 ? "1" : "0",
      cl_crosshairsize: String(Number((raw[14] / 10).toFixed(1))),
    };
  }

  function encodeShareCode(cvars) {
    const f = (k, d) => {
      const n = parseFloat(cvars[k]);
      return Number.isFinite(n) ? n : d;
    };
    const i = (k, d) => {
      const n = parseFloat(cvars[k]);
      return Number.isFinite(n) ? Math.round(n) : d;
    };

    const raw = new Uint8Array(18);
    raw[1] = 1;
    raw[2] = fromSigned(Math.round(clamp(f("cl_crosshairgap", -2), -12.8, 12.7) * 10));
    raw[3] = Math.round(clamp(f("cl_crosshair_outlinethickness", 1), 0, 3) * 2) & 0xff;
    raw[4] = clamp(i("cl_crosshaircolor_r", 50), 0, 255);
    raw[5] = clamp(i("cl_crosshaircolor_g", 250), 0, 255);
    raw[6] = clamp(i("cl_crosshaircolor_b", 50), 0, 255);
    raw[7] = clamp(i("cl_crosshairalpha", 255), 0, 255);
    raw[8] = clamp(i("cl_crosshair_dynamic_splitdist", 7), 0, 255);
    raw[9] = fromSigned(Math.round(clamp(f("cl_fixedcrosshairgap", 3), -12.8, 12.7) * 10));

    const color = clamp(i("cl_crosshaircolor", 1), 0, 5);
    const outline = i("cl_crosshair_drawoutline", 0) ? 1 : 0;
    const innerMod = clamp(Math.round(f("cl_crosshair_dynamic_splitalpha_innermod", 1) * 10), 0, 10);
    const outerMod = clamp(Math.round(f("cl_crosshair_dynamic_splitalpha_outermod", 0.5) * 10), 0, 10);
    const splitRatio = clamp(Math.round(f("cl_crosshair_dynamic_maxdist_splitratio", 0.3) * 10), 0, 10);

    raw[10] = (color & 0x07) | (outline << 3) | ((innerMod & 0x0f) << 4);
    raw[11] = (outerMod & 0x0f) | ((splitRatio & 0x0f) << 4);
    raw[12] = clamp(Math.round(f("cl_crosshairthickness", 0.5) * 10), 0, 255);

    const gapWeapon = i("cl_crosshairgap_useweaponvalue", 0) ? 1 : 0;
    const style = clamp(i("cl_crosshairstyle", 4), 0, 5);
    const dot = i("cl_crosshairdot", 0) ? 1 : 0;
    const useAlpha = i("cl_crosshairusealpha", 1) ? 1 : 0;
    const tStyle = i("cl_crosshair_t", 0) ? 1 : 0;

    raw[13] =
      (gapWeapon & 1) |
      ((style & 0x07) << 1) |
      (dot << 4) |
      (useAlpha << 6) |
      (tStyle << 7);
    raw[14] = clamp(Math.round(f("cl_crosshairsize", 2.5) * 10), 0, 255);

    let sum = 0;
    for (let idx = 1; idx < 18; idx++) sum = (sum + raw[idx]) & 0xff;
    raw[0] = sum;

    let big = 0n;
    for (let idx = 0; idx < 18; idx++) {
      big = (big << 8n) | BigInt(raw[idx]);
    }

    let out = "";
    for (let c = 0; c < 25; c++) {
      const rem = Number(big % BASE);
      big = big / BASE;
      out += DICT[rem];
    }

    return "CSGO-" + out.match(/.{1,5}/g).join("-");
  }

  window.CalibreShareCode = { decodeShareCode, encodeShareCode };
})();
