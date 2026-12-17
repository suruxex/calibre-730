# Security & Integrity / Безопасность и проверка целостности

## Verifying Official Releases (SHA-256)

Always verify downloaded archives and `CALIBRE.exe` against the `SHA256SUMS.txt` attached to the official [GitHub Release](https://github.com/suruxex/calibre-730/releases/latest):

```powershell
Get-FileHash .\CALIBRE-730-v1.1.0-beta-win64.zip -Algorithm SHA256
Get-FileHash .\CALIBRE-730\CALIBRE.exe -Algorithm SHA256
```

## Privacy Guarantee

- **Zero Telemetry:** `CALIBRE // 730` makes no outbound internet requests and collects no analytics.
- **Local-Only Execution:** All HTTP/WebSocket/Netcon traffic binds strictly to `127.0.0.1`.
- **User Files Stay Local:** Discovered Steam profiles, configs, preferences, and snapshots remain in `%USERPROFILE%\.calibre730\`.

## Reporting Issues or Unauthorized Mirrors

Report vulnerabilities or unauthorized re-uploads directly via GitHub Issues or [suruxex/calibre-730](https://github.com/suruxex/calibre-730).

---

© 2026. Mao Novikov. All rights reserved.
