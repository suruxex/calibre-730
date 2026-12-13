"""Live TCP console bridge for CS:GO launched with -netconport <port>."""

from __future__ import annotations

import socket
import time
from typing import Iterable


DEFAULT_NETCON_HOST = "127.0.0.1"
DEFAULT_NETCON_PORT = 2121


def _sanitize_command(cmd: str) -> str:
    """Strip CR/LF injection and blank whitespace so each command is one clean line."""
    line = str(cmd).replace("\r", " ").replace("\n", " ").strip()
    return line


def test_connection(
    host: str = DEFAULT_NETCON_HOST,
    port: int = DEFAULT_NETCON_PORT,
    timeout: float = 0.65,
) -> dict[str, object]:
    """Probe whether CS:GO's -netconport listener is accepting local TCP connections."""
    try:
        p = int(port)
    except (TypeError, ValueError):
        return {"connected": False, "host": host, "port": port, "error": "Invalid port"}
    if not (1 <= p <= 65535):
        return {"connected": False, "host": host, "port": p, "error": "Port out of range"}

    t0 = time.perf_counter()
    try:
        with socket.create_connection((host, p), timeout=timeout):
            latency_ms = round((time.perf_counter() - t0) * 1000, 1)
            return {
                "connected": True,
                "host": host,
                "port": p,
                "latency_ms": latency_ms,
                "error": "",
            }
    except OSError as exc:
        return {
            "connected": False,
            "host": host,
            "port": p,
            "latency_ms": None,
            "error": str(exc),
        }


def send_commands(
    commands: Iterable[str],
    host: str = DEFAULT_NETCON_HOST,
    port: int = DEFAULT_NETCON_PORT,
    timeout: float = 1.0,
) -> dict[str, object]:
    """Send sanitized console commands over CS:GO -netconport TCP socket."""
    clean_cmds = [c for c in (_sanitize_command(x) for x in commands) if c]
    if not clean_cmds:
        return {"ok": True, "sent": 0, "host": host, "port": int(port), "response": ""}

    p = int(port)
    payload = ("\r\n".join(clean_cmds) + "\r\n").encode("utf-8")
    try:
        with socket.create_connection((host, p), timeout=timeout) as sock:
            sock.settimeout(0.25)
            sock.sendall(payload)
            chunks: list[bytes] = []
            # Brief non-blocking drain for any echo/console response
            try:
                while len(chunks) < 8:
                    data = sock.recv(4096)
                    if not data:
                        break
                    chunks.append(data)
            except (socket.timeout, TimeoutError, OSError):
                pass
            resp_text = b"".join(chunks).decode("utf-8", errors="replace").strip()
            return {
                "ok": True,
                "sent": len(clean_cmds),
                "host": host,
                "port": p,
                "response": resp_text,
                "commands": clean_cmds,
            }
    except OSError as exc:
        return {
            "ok": False,
            "sent": 0,
            "host": host,
            "port": p,
            "error": str(exc),
            "commands": clean_cmds,
        }
