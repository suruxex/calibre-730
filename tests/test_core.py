"""Unit & integration tests for CALIBRE // 730."""

from __future__ import annotations

import json
import sys
import threading
import unittest
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from calibre.cfg_parser import compute_diff, parse_cfg, serialize_cfg
from calibre.server import start_server
from calibre.sharecode import decode_sharecode, encode_sharecode


class TestShareCode(unittest.TestCase):
    def test_real_pro_sharecodes_decode_and_roundtrip(self) -> None:
        cases = [
            ("CSGO-s5Qbj-nvF89-cJjDd-mRdSG-5Yt4N", 4, 1.0, -4.0, 4),
            ("CSGO-HurWU-QvLHO-uJUkC-9DUU8-euzQN", 4, 2.0, -4.0, 5),
            ("CSGO-KDOkV-jUpoE-GdhAh-YzbZL-MYXTB", 4, 1.5, -2.2, 5),
        ]
        for code, exp_style, exp_size, exp_gap, exp_color in cases:
            decoded = decode_sharecode(code)
            self.assertEqual(decoded["cl_crosshairstyle"], exp_style)
            self.assertAlmostEqual(decoded["cl_crosshairsize"], exp_size, places=1)
            self.assertAlmostEqual(decoded["cl_crosshairgap"], exp_gap, places=1)
            self.assertEqual(decoded["cl_crosshaircolor"], exp_color)

            re_encoded = encode_sharecode(decoded)
            self.assertEqual(re_encoded, code)

    def test_invalid_sharecode_rejected(self) -> None:
        with self.assertRaises(ValueError):
            decode_sharecode("CSGO-BAD-CODE")
        # Tamper last character so checksum breaks
        with self.assertRaises(ValueError):
            decode_sharecode("CSGO-s5Qbj-nvF89-cJjDd-mRdSG-5Yt4A")


class TestCfgParser(unittest.TestCase):
    SAMPLE = '''
// Custom comment preserved
sensitivity "1.85"
cl_crosshairsize "2.0"; cl_crosshairgap "-3.0"
alias "+jumpthrow" "+jump;-attack;-attack2"
alias "-jumpthrow" "-jump"
bind "v" "+jumpthrow"
bind "MWHEELDOWN" "+jump"
bind "f" "say http://example.com" // inline note with URL
echo "Loaded OK"
host_writeconfig
'''

    def test_parse_and_preserve(self) -> None:
        parsed = parse_cfg(self.SAMPLE)
        self.assertEqual(parsed.cvars["sensitivity"], "1.85")
        self.assertEqual(parsed.cvars["cl_crosshairsize"], "2.0")
        self.assertEqual(parsed.cvars["cl_crosshairgap"], "-3.0")
        self.assertEqual(parsed.aliases["+jumpthrow"], "+jump;-attack;-attack2")
        self.assertEqual(parsed.binds["v"], "+jumpthrow")
        self.assertEqual(parsed.binds["MWHEELDOWN"], "+jump")
        self.assertEqual(parsed.binds["f"], "say http://example.com")
        self.assertTrue(parsed.has_host_writeconfig)
        self.assertIn('echo "Loaded OK"', parsed.custom_lines)

    def test_patch_mode_preserves_comments_and_updates_values(self) -> None:
        parsed = parse_cfg(self.SAMPLE)
        data = parsed.to_dict()
        data["cvars"]["sensitivity"] = "2.10"
        data["binds"]["k"] = "drop"
        patched = serialize_cfg(data, mode="patch", original_text=self.SAMPLE)
        self.assertIn("// Custom comment preserved", patched)
        self.assertIn('sensitivity "2.10"', patched)
        self.assertIn('bind "k" "drop"', patched)
        diff = compute_diff(self.SAMPLE, patched, "autoexec.cfg")
        self.assertTrue(diff["changed"])
        self.assertGreater(diff["added"], 0)

    def test_diagnostics_detect_missing_alias_and_low_rate(self) -> None:
        raw = 'rate "64000"\nbind "v" "+missing_macro"\nm_rawinput "0"\n'
        parsed = parse_cfg(raw)
        codes = {d["code"] for d in parsed.to_dict()["diagnostics"]}
        self.assertIn("LOW_RATE", codes)
        self.assertIn("MISSING_ALIAS", codes)
        self.assertIn("RAWINPUT_OFF", codes)


class TestHttpApi(unittest.TestCase):
    def test_server_endpoints(self) -> None:
        import tempfile

        httpd, port, runtime = start_server(port=0, auto_shutdown=False)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        try:
            with opener.open(f"http://127.0.0.1:{port}/api/health") as resp:
                self.assertEqual(resp.status, 200)
                health = json.loads(resp.read().decode("utf-8"))
                self.assertTrue(health["ok"])

            with opener.open(f"http://127.0.0.1:{port}/api/bootstrap") as resp:
                boot = json.loads(resp.read().decode("utf-8"))
                self.assertGreater(len(boot["catalog"]), 30)
                self.assertGreaterEqual(len(boot["pro_presets"]), 5)
                self.assertIn("active_file", boot)

            with opener.open(f"http://127.0.0.1:{port}/styles.css") as resp:
                self.assertEqual(resp.status, 200)

            req = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/sharecode/decode",
                data=json.dumps({"code": "CSGO-s5Qbj-nvF89-cJjDd-mRdSG-5Yt4N"}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with opener.open(req) as resp:
                dec = json.loads(resp.read().decode("utf-8"))
                self.assertEqual(dec["cvars"]["cl_crosshairstyle"], 4)

            ser_req = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/serialize",
                data=json.dumps({
                    "state": {
                        "cvars": {"sensitivity": "1.95", "cl_crosshairsize": "2.0"},
                        "binds": {"v": "+jumpthrow"},
                        "aliases": {"+jumpthrow": "+jump;-attack;-attack2"},
                        "custom_lines": [],
                        "has_host_writeconfig": True,
                    },
                    "mode": "organized",
                    "original_text": "",
                    "filename": "autoexec.cfg",
                    "ensure_host_writeconfig": True,
                }).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with opener.open(ser_req) as resp:
                ser = json.loads(resp.read().decode("utf-8"))
                self.assertIn('sensitivity "1.95"', ser["raw_text"])
                self.assertIn('bind "v" "+jumpthrow"', ser["raw_text"])
                self.assertTrue(ser["diff"]["changed"])

            with tempfile.TemporaryDirectory() as tmpdir:
                target = Path(tmpdir) / "test_autoexec.cfg"
                save_req = urllib.request.Request(
                    f"http://127.0.0.1:{port}/api/save",
                    data=json.dumps({"path": str(target), "raw_text": ser["raw_text"]}).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with opener.open(save_req) as resp:
                    saved = json.loads(resp.read().decode("utf-8"))
                    self.assertEqual(saved["saved"]["path"], str(target))
                self.assertTrue(target.exists())
                self.assertIn('sensitivity "1.95"', target.read_text(encoding="utf-8"))

            # Test video.txt serialize + save with create_backup=False
            with tempfile.TemporaryDirectory() as vdir:
                vpath = Path(vdir) / "video.txt"
                vpath.write_text('"VideoConfig"\n{\n\t"VendorID"\t\t"4318"\n\t"setting.defaultres"\t\t"1920"\n}\n', encoding="utf-8")
                vsave_req = urllib.request.Request(
                    f"http://127.0.0.1:{port}/api/video/save",
                    data=json.dumps({
                        "path": str(vpath),
                        "values": {"setting.defaultres": "1280", "setting.defaultresheight": "960", "setting.aspectratiomode": "0"},
                        "original_raw": vpath.read_text(encoding="utf-8"),
                        "create_backup": False,
                    }).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with opener.open(vsave_req) as resp:
                    vsaved = json.loads(resp.read().decode("utf-8"))
                    self.assertFalse(vsaved["saved"]["backup_created"])
                written_vdf = vpath.read_text(encoding="utf-8")
                self.assertIn('"VendorID"\t\t"4318"', written_vdf)
                self.assertIn('"setting.defaultres"\t\t"1280"', written_vdf)
        finally:
            runtime.request_shutdown()
            httpd.server_close()

    def test_video_txt_roundtrip_preserves_vendor_keys(self) -> None:
        from calibre.video_txt import diff_video_txt, parse_video_txt, serialize_video_txt

        raw = '"VideoConfig"\n{\n\t"setting.cpu_level"\t\t"0"\n\t"setting.defaultres"\t\t"1920"\n\t"VendorID"\t\t"4318"\n\t"DeviceID"\t\t"9988"\n}\n'
        parsed = parse_video_txt(raw)
        self.assertEqual(parsed["VendorID"], "4318")
        updated = dict(parsed)
        updated["setting.defaultres"] = "1280"
        updated["setting.defaultresheight"] = "960"
        patched = serialize_video_txt(updated, raw)
        self.assertIn('"VendorID"\t\t"4318"', patched)
        self.assertIn('"DeviceID"\t\t"9988"', patched)
        self.assertIn('"setting.defaultres"\t\t"1280"', patched)
        self.assertIn('"setting.defaultresheight"\t\t"960"', patched)
        diff = diff_video_txt(parsed, updated)
        self.assertEqual(diff["changed_count"], 2)

    def test_netcon_tcp_bridge(self) -> None:
        import socket
        from calibre.netcon import send_commands, test_connection

        received: list[bytes] = []
        srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        srv.bind(("127.0.0.1", 0))
        srv.listen(2)
        port = srv.getsockname()[1]

        def accept_loop() -> None:
            for _ in range(2):
                conn, _ = srv.accept()
                try:
                    data = conn.recv(4096)
                    if data:
                        received.append(data)
                        conn.sendall(b"ok\n")
                finally:
                    conn.close()

        th = threading.Thread(target=accept_loop, daemon=True)
        th.start()
        try:
            probe = test_connection(port=port)
            self.assertTrue(probe["connected"])
            push = send_commands(["cl_crosshairsize 2", "viewmodel_fov 68\nquit"], port=port)
            self.assertTrue(push["ok"])
            self.assertEqual(push["sent"], 2)
            th.join(timeout=2.0)
            joined = b"".join(received).decode("utf-8")
            self.assertIn("cl_crosshairsize 2\r\n", joined)
            self.assertNotIn("\nquit", joined)
        finally:
            srv.close()

    def test_patch_mode_appends_new_custom_lines_and_viewmodel_presetpos_diag(self) -> None:
        from calibre.cfg_parser import parse_cfg, serialize_cfg

        orig = 'viewmodel_offset_x "2.5"\nviewmodel_presetpos "1"\n'
        parsed = parse_cfg(orig)
        diag_codes = {d["code"] for d in parsed.to_dict()["diagnostics"]}
        self.assertIn("VIEWMODEL_PRESETPOS_LOCKED", diag_codes)

        state = {
            "cvars": {"viewmodel_offset_x": "2.5", "viewmodel_presetpos": "0"},
            "binds": {},
            "aliases": {},
            "custom_lines": ["sv_cheats 1", "mp_warmup_end"],
            "has_host_writeconfig": True,
        }
        patched = serialize_cfg(state, mode="patch", original_text=orig, ensure_host_writeconfig=True)
        self.assertIn('viewmodel_presetpos "0"', patched)
        self.assertIn("sv_cheats 1", patched)
        self.assertIn("mp_warmup_end", patched)
        self.assertIn("host_writeconfig", patched)

    def test_restore_differentiates_video_txt_vs_cfg(self) -> None:
        import tempfile
        import urllib.request
        from calibre.server import start_server

        httpd, port, runtime = start_server(port=0, auto_shutdown=False)
        th = threading.Thread(target=httpd.serve_forever, daemon=True)
        th.start()
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        try:
            with tempfile.TemporaryDirectory() as td:
                tp = Path(td)
                vbak = tp / "video__cfg__20261217.txt"
                vdest = tp / "video.txt"
                vbak.write_text('"VideoConfig"\n{\n\t"setting.defaultres"\t\t"1440"\n}\n', encoding="utf-8")
                req = urllib.request.Request(
                    f"http://127.0.0.1:{port}/api/restore",
                    data=json.dumps({"backup_path": str(vbak), "target_path": str(vdest), "create_backup": False}).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with opener.open(req) as resp:
                    body = json.loads(resp.read().decode("utf-8"))
                    self.assertEqual(body["kind"], "video")
                    self.assertEqual(body["values"]["setting.defaultres"], "1440")
                self.assertIn('"1440"', vdest.read_text(encoding="utf-8"))
        finally:
            runtime.request_shutdown()
            httpd.server_close()

    def test_steam_discovery_detects_csgo_legacy_folder(self) -> None:
        import tempfile
        import calibre.steam_discovery as sd

        with tempfile.TemporaryDirectory() as td:
            fake_steam = Path(td) / "Steam"
            cfg_dir = fake_steam / "steamapps" / "common" / "csgo legacy" / "csgo" / "cfg"
            cfg_dir.mkdir(parents=True, exist_ok=True)
            (cfg_dir / "autoexec.cfg").write_text('cl_crosshairsize "3.0"\n', encoding="utf-8")

            orig_finder = sd._read_steam_registry_path
            sd._read_steam_registry_path = lambda: fake_steam
            try:
                env = sd.discover_csgo_environment()
            finally:
                sd._read_steam_registry_path = orig_finder

            labels = [d["label"] for d in env["game_cfg_dirs"]]
            self.assertIn("csgo legacy", labels)
            legacy_entry = next(d for d in env["game_cfg_dirs"] if d["label"] == "csgo legacy")
            self.assertEqual([f["name"] for f in legacy_entry["files"]], ["autoexec.cfg"])

    def test_cvar_catalog_supports_panorama_precision_steps(self) -> None:
        from calibre.cvar_catalog import CVAR_CATALOG

        by_name = {c["name"]: c for c in CVAR_CATALOG}
        for cvar in ("cl_crosshairsize", "cl_crosshairthickness", "cl_crosshairgap", "cl_crosshair_outlinethickness", "cl_fixedcrosshairgap"):
            self.assertEqual(by_name[cvar]["step"], 0.1)

    def test_studio2_webgl_and_svg_assets_served(self) -> None:
        import struct

        models_dir = ROOT / "assets" / "models"
        svg_dir = ROOT / "assets" / "hud" / "svg"
        scenes_dir = ROOT / "assets" / "scenes"

        for stem, teams in (("ak47", ("", "_ct", "_t")), ("awp", ("", "_ct", "_t")), ("deagle", ("", "_ct", "_t")), ("karambit", ("", "_ct", "_t")), ("knife_ct", ("", "_ct")), ("knife_t", ("", "_t"))):
            for suffix in teams:
                cvm_path = models_dir / f"{stem}{suffix}.cvm"
                self.assertTrue(cvm_path.exists(), f"Missing 3D viewmodel mesh: {cvm_path}")
                header = cvm_path.read_bytes()[:16]
                magic, num_verts, num_indices, num_groups = struct.unpack("<4sIII", header)
                self.assertEqual(magic, b"CVM1")
                self.assertGreater(num_verts, 100)
                self.assertGreater(num_indices, 100)
                self.assertGreaterEqual(num_groups, 1)

        for svg_name in ("health.svg", "shield.svg", "ct_logo.svg", "t_logo.svg", "ak47.svg", "awp.svg", "deagle.svg", "karambit.svg", "knife.svg", "knife_t.svg", "incgrenade.svg", "c4.svg", "defuser.svg"):
            self.assertTrue((svg_dir / svg_name).exists(), f"Missing SVG asset: {svg_name}")

        for hud_png in ("hud_cross.png", "hud_armor_helmet.png", "hud_bullet.png", "hud_defuser.png", "hud_zone_a.png", "hud_zone_b.png", "tc_bg_ct.png", "tc_bg_t.png", "tc_dead.png", "tc_bot.png"):
            self.assertTrue((ROOT / "assets" / "hud" / hud_png).exists(), f"Missing Valve HUD PNG: {hud_png}")

        fonts_dir = ROOT / "assets" / "fonts"
        for f_name in ("Stratum2-Bold.ttf", "Stratum2-BoldMono.ttf", "Stratum2-Medium.ttf", "Stratum2-Regular.ttf"):
            self.assertTrue((fonts_dir / f_name).exists(), f"Missing font asset: {f_name}")

        for scene_name in ("inferno", "mirage", "dust2", "nuke", "cache"):
            self.assertTrue((scenes_dir / f"csgo_pano_{scene_name}.webp").exists())
            self.assertTrue((scenes_dir / f"csgo_radar_{scene_name}.png").exists())

        httpd, port, runtime = start_server(port=0, auto_shutdown=False)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        try:
            checks = [
                ("/assets/models/ak47.cvm", "application/octet-stream"),
                ("/assets/models/knife_ct.cvm", "application/octet-stream"),
                ("/assets/models/knife_t.cvm", "application/octet-stream"),
                ("/assets/models/tex_ak47.webp", "image/webp"),
                ("/assets/models/nrm_ct_fbi_glove.webp", "image/webp"),
                ("/assets/models/nrm_scope_awp.webp", "image/webp"),
                ("/assets/models/exp_pist_deagle.webp", "image/webp"),
                ("/assets/models/exp_karam.webp", "image/webp"),
                ("/assets/hud/svg/knife.svg", "image/svg+xml"),
                ("/assets/fonts/Stratum2-Bold.ttf", "font/ttf"),
                ("/assets/audio/ak47_shot.wav", "audio/wav"),
                ("/assets/scenes/csgo_radar_inferno.png", "image/png"),
            ]
            for route, expected_mime in checks:
                with opener.open(f"http://127.0.0.1:{port}{route}") as resp:
                    self.assertEqual(resp.status, 200)
                    ctype = resp.headers.get("Content-Type", "")
                    self.assertTrue(ctype.startswith(expected_mime), f"{route} Content-Type={ctype}")
                    self.assertGreater(len(resp.read()), 64)
        finally:
            runtime.request_shutdown()
            httpd.server_close()

    def test_all_pro_presets_sharecodes_valid(self) -> None:
        from calibre.cvar_catalog import PRO_PRESETS

        self.assertGreaterEqual(len(PRO_PRESETS), 8)
        for pro in PRO_PRESETS:
            dec = decode_sharecode(pro["sharecode"])
            self.assertAlmostEqual(
                float(dec["cl_crosshairsize"]),
                float(pro["cvars"]["cl_crosshairsize"]),
                places=1,
                msg=f"Share code mismatch for {pro['id']}",
            )
            self.assertIn("cl_bob_lower_amt", pro["cvars"])
            self.assertIn("cl_hud_color", pro["cvars"])

    def test_cfg_compare_sections_and_endpoint(self) -> None:
        from calibre.cfg_parser import compare_configs

        left = 'cl_crosshairsize "2"\nsensitivity "1.5"\nbind "space" "+jump"\nalias "+jt" "+jump"\n'
        right = 'cl_crosshairsize "1.5"\nsensitivity "1.5"\nviewmodel_fov "68"\nbind "space" "+duck"\nbind "v" "noclip"\n'
        res = compare_configs(left, right)
        sec_ids = {s["id"]: s for s in res["sections"]}
        self.assertIn("crosshair", sec_ids)
        self.assertIn("viewmodel", sec_ids)
        self.assertIn("binds", sec_ids)
        self.assertIn("aliases", sec_ids)
        self.assertNotIn("mouse", sec_ids)
        self.assertEqual(sec_ids["viewmodel"]["added"], 1)
        self.assertEqual(sec_ids["crosshair"]["changed"], 1)
        self.assertEqual(sec_ids["aliases"]["removed"], 1)

        httpd, port, runtime = start_server(port=0, auto_shutdown=False)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        try:
            payload = json.dumps({"left_text": left, "right_text": right, "right_name": "b.cfg"}).encode("utf-8")
            req = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/cfg/compare",
                data=payload,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with opener.open(req) as resp:
                self.assertEqual(resp.status, 200)
                data = json.loads(resp.read().decode("utf-8"))
                self.assertEqual(data["right_name"], "b.cfg")
                self.assertEqual(data["total"], res["total"])
        finally:
            runtime.request_shutdown()
            httpd.server_close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
