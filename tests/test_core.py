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


if __name__ == "__main__":
    unittest.main(verbosity=2)
