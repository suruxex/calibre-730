"""GUI-windowed entry point (no console window via pythonw.exe)."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from calibre.__main__ import main

if __name__ == "__main__":
    raise SystemExit(main())
