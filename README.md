# CALIBRE // 730

**RUS / ENG** — [English](#english) · [Русский](#русский)

![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=flat-square&logo=python&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![CSharp](https://img.shields.io/badge/C%23-.NET%20Launcher-512BD4?style=flat-square&logo=dotnet&logoColor=white)
![Status](https://img.shields.io/badge/Status-BETA-FF8C2A?style=flat-square)

---

## English

**Precision CS:GO Legacy Config Instrument** — standalone desktop studio for configuring Counter-Strike (`appId 730`) configs (`autoexec.cfg`, `config.cfg`, `video.txt`) with zero third-party runtime dependencies.

> [!WARNING]
> **BETA VERSION:** This application is currently a **BETA** build and will continue to be developed and refined in future updates. Always verify changes in the confirmation dialog before overwriting any configuration file.

Built in an **Architectural Slate & Optical Telemetry** aesthetic: matte gunmetal chassis, 1px drafting gridlines, pixel-snapped optics, live game viewmodels, and native Windows Explorer integration.

### Key Features

- **Standalone Desktop Window ([CALIBRE.exe](CALIBRE.exe) / [launch.pyw](launch.pyw))** — Launches in an isolated Edge/Chrome `--app` window with native Windows Explorer file/folder dialogs, automatic server shutdown on close, and zero external Python packages required.
- **Dual Depth Mode (`PLAYER` ⇄ `PRO`) & Bilingual UI (`RU` / `EN`)** — Guided mode for everyday setups alongside deep Source CVar telemetry for competitive play.
- **01 // Aim & Optical Reticle Studio**
  - Authentic 1080p CS:GO Panorama crosshair stage & integer pixel-snapped renderer (`cl_crosshairstyle 0..5`, recoil & movement spread simulation, outline, dot, T-style, alpha, RGB) over CS:GO maps (*Mirage, Dust 2, Inferno Banana/Mid, Nuke, Cache, Ancient, Anubis, Optical Grid*) with draggable placement and **2.5× Optical Pixel Loupe**.
  - **1:1 Byte-Exact Share Code Engine** (`CSGO-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX`) — live two-way encode & decode verified against pro codes.
  - **eDPI & `cm/360°` Ballistic Calculator** with live Pro Sensitivity Spectrum (*NiKo, ropz, ZywOo, m0NESY, s1mple*).
- **02 // WebGL 3D Viewmodel, Aspect Ratio & Live Panorama HUD**
  - Real Source `.mdl` 3D first-person WebGL viewmodels (**AK-47**, **AWP**, **Desert Eagle**, **★ Karambit**, **CT Knife**, **T Knife**) with `Quaternion48S` skeletal poses, per-map Half-Lambert DX9 lighting, and 1:1 Source camera projection (`viewmodel_fov`, `viewmodel_offset_x/y/z`, `cl_righthand`, run bobbing).
  - Framebuffer simulation of `16:9`, `16:10`, `4:3 Stretched`, and `4:3 Black Bars` with crisp pixel-aligned crosshair and genuine Panorama SVG + `Stratum2` HUD/radar overlay (`cl_hud_color`, `cl_radar_scale`, team counter, armor/HP glass panel, utility rack).
- **03 // Interactive Keymatrix & Alias Composer**
  - Clickable ANSI keyboard + 5-button mouse + scroll wheel with physical keypress capture (`Listen Key`), Buy-Bind Builder, and 1-click macros (*Jumpthrow, Crouch-Jump, Clutch Mode, AWP Quick-Switch*).
- **04 // Engine, Netcode, Spatial Audio, `-netconport` & `video.txt` Editor**
  - 64-tick vs 128-tick interpolation calculator (`cl_interp_ratio / cl_updaterate`) and spatial audio cone visualizer (`snd_front_headphone_position`, `snd_rear_headphone_position`, `snd_mixahead`).
  - **Live CS:GO Bridge (`-netconport 2121`)** — local TCP console sync pushes crosshair, viewmodel, HUD, and sensitivity changes straight into running CS:GO.
  - **Visual `video.txt` (Valve VDF) Graphics Editor** — adjusts resolution, aspect ratio, gamma, shadows, MSAA, player contrast boost, and multicore rendering while preserving `VendorID`/`DeviceID` hardware keys.
- **05 // Pro Archive, PNG Profile Card & Write Safety**
  - Built-in pro presets and Selective Merge (*Crosshair Only*, *Crosshair + Viewmodel*, *Full Config*).
  - **1200×630 PNG Profile Card Exporter** — generates a high-resolution telemetry card ready for clipboard copy or PNG save.
  - **Mandatory Save Confirmation & Backup Consent** — prompts explicitly before overwriting `.cfg` or `video.txt` and asks permission for timestamped automatic backups (`~/.calibre730/backups`).

### Tech Stack

| Component | Language | Purpose |
|---|---|---|
| Core Server, VDF/CFG Parsers, Discovery, Share Code, Netcon | **Python** | Zero-dependency stdlib backend (`calibre/`) |
| Live Reticle, WebGL Viewmodel & HUD Stage, Card Exporter | **JavaScript / WebGL + HTML5 Canvas** | Interactive 3D viewmodel renderer & pixel-snapped UI (`ui/`) |
| Optical Telemetry Theme & Layout | **CSS3** | Architectural Slate chassis styling (`ui/styles.css`) |
| Standalone Windows Entrypoint | **C# (.NET)** | Silent native launcher (`launcher/CalibreLauncher.cs` → `CALIBRE.exe`) |

### Running & Building

- **Quick Start (Windows):** Double-click **`CALIBRE.exe`** (or run `pythonw launch.pyw`).
- **CLI / Cross-Platform:** `python -m calibre`
- **Run Tests:** `python tests/test_core.py`
- **Rebuild `CALIBRE.exe`:**
```powershell
python -m calibre.icon_gen
C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /target:winexe /optimize+ /win32icon:assets\calibre.ico /out:CALIBRE.exe launcher\CalibreLauncher.cs
```

### License & Integrity

Licensed under a proprietary source-available [LICENSE](LICENSE) (`All rights reserved` — personal use and inspection permitted; redistribution, copying, rebranding, or commercial use prohibited). Verify release binaries against `SHA256SUMS.txt` (see [SECURITY.md](SECURITY.md)).

---

## Русский

**Точный настольный конфигуратор для CS:GO Legacy (`appId 730`)** — автономная студия настройки `autoexec.cfg`, `config.cfg` и `video.txt` без сторонних зависимостей.

> [!WARNING]
> **БЕТА-ВЕРСИЯ:** Приложение находится в статусе **BETA** и будет активно дорабатываться в последующих обновлениях. Точность визуализации, инструментарий и совместимость постоянно развиваются — всегда проверяйте сводку изменений в окне подтверждения перед сохранением конфигов.

Интерфейс построен в эстетике лабораторного оптического прибора: матовый сланец, чёткая 1px сетка, точные векторные/пиксельные визуализаторы, реальные игровые сцены и нативные диалоги Windows.

### Основные возможности

- **Отдельное окно рабочего стола ([CALIBRE.exe](CALIBRE.exe) / [launch.pyw](launch.pyw))** — запускается в изолированном окне приложения (`--app`) без браузерных вкладок, с проводником Windows и автозакрытием фона при выходе.
- **Два уровня глубины (`ИГРОК` ⇄ `PRO`) и двуязычный интерфейс (`RU` / `EN`)** — понятные подсказки для быстрой настройки или полная телеметрия Source CVars для турнирной игры.
- **01 // Прицел и сенса**
  - Аутентичный рендер прицела CS:GO Panorama 1080p с пиксельной привязкой (`cl_crosshairstyle 0..5`, симуляция стрельбы и стрейфа, обводка, точка, T-режим, альфа, RGB) поверх карт (*Mirage, Dust 2, Inferno Banana/Mid, Nuke, Cache, Ancient, Anubis, сетка*) с перетаскиванием прицела и **лупой 2.5×**.
  - **Точный Share Code** (`CSGO-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX`) — двухсторонняя кодировка и декодировка 1:1 к игре.
  - **Калькулятор eDPI и `см/360°`** со спектром чувствительности про-игроков (*NiKo, ropz, ZywOo, m0NESY, s1mple*).
- **02 // 3D-руки, HUD и разрешение**
  - Реальные 3D-модели Source `.mdl` в WebGL (**AK-47**, **AWP**, **Desert Eagle**, **★ Karambit**, **Нож КТ**, **Нож Т**) со скелетной анимацией, нативным освещением под каждую карту и точной камерой (`viewmodel_fov`, `viewmodel_offset_x/y/z`, `cl_righthand`, раскачка при беге).
  - Симуляция форматов `16:9`, `16:10`, `4:3 Stretch` и `4:3 Black Bars` с чётким прицелом, подлинным шрифтом `Stratum2`, SVG-иконками Panorama и официальными радарами (`cl_hud_color`, `cl_radar_scale`, счётчик команд, гранаты, боезапас).
- **03 // Клавиатура и бинды**
  - Интерактивная клавиатура ANSI и 5-кнопочная мышь с захватом физических нажатий (`Нажать клавишу`), конструктором закупа и макросами в один клик (*Jumpthrow, Crouch-Jump, Clutch Mode, AWP Quick-Switch*).
- **04 // Движок, сеть, звук, Live-мост `-netconport` и редактор `video.txt`**
  - Расчёт интерполяции 64 / 128 тикрейта и полярная диаграмма пространственного звука.
  - **Live-мост с CS:GO (`-netconport 2121`)** — отправка изменений прицела, рук, HUD и сенсы прямо в запущенную игру по локальному TCP-сокету.
  - **Редактор `video.txt` (Valve VDF)** — настройка разрешения, соотношения сторон, гаммы, теней, MSAA, контраста игроков и многоядерности без затирания `VendorID`/`DeviceID`.
- **05 // Pro-архив, карточка профиля (PNG) и защита от перезаписи**
  - Профили про-игроков и выборочное слияние (*Только прицел*, *Прицел + Руки*, *Весь конфиг*).
  - **Экспорт карточки `1200×630` в PNG** с копированием в буфер обмена или сохранением файла.
  - **Обязательное подтверждение сохранения и запрос на авто-бэкапы** — ни один файл не перезаписывается без подтверждения; резервные копии хранятся локально в `~/.calibre730/backups`.

### Технологии

| Компонент | Язык | Назначение |
|---|---|---|
| Локальный сервер, парсеры VDF/CFG, Steam-поиск, Share Code, Netcon | **Python** | Автономный бэкенд на стандартной библиотеке (`calibre/`) |
| Оптические вьюпорты, HUD/Viewmodel-рендер, экспорт PNG | **JavaScript / HTML5 Canvas** | Интерактивный интерфейс без фреймворков (`ui/`) |
| Тёмная инженерная тема | **CSS3** | Оформление шасси (`ui/styles.css`) |
| Лаунчер для Windows | **C# (.NET)** | Тихий запуск приложения (`launcher/CalibreLauncher.cs` → `CALIBRE.exe`) |

### Запуск и сборка

- **Быстрый старт (Windows):** запустите **`CALIBRE.exe`** (или `pythonw launch.pyw`).
- **Через консоль:** `python -m calibre`
- **Тесты:** `python tests/test_core.py`
- **Пересборка `CALIBRE.exe`:**
```powershell
python -m calibre.icon_gen
C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /target:winexe /optimize+ /win32icon:assets\calibre.ico /out:CALIBRE.exe launcher\CalibreLauncher.cs
```

### Лицензия и проверка подлинности

Распространяется по проприетарной лицензии [LICENSE](LICENSE) (`All rights reserved` — разрешён просмотр и личное использование; копирование, перезалив, форк-клоны и продажа запрещены). Проверяйте хеши релизов через `SHA256SUMS.txt` (см. [SECURITY.md](SECURITY.md)).

---

© 2026. Mao Novikov. All rights reserved.
