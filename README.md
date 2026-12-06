# Pit Wall Card (F1)

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/M3rg3d0wn)
[![GitHub Downloads](https://img.shields.io/github/downloads/m3rg3d0wn/Pit-Wall/total?style=for-the-badge&color=E10600&label=Downloads)](https://github.com/m3rg3d0wn/Pit-Wall/releases)

An illustrated, zero-dependency Formula 1 Lovelace dashboard card for Home Assistant — plus a companion **Race & Track Flag Lights** Automation Blueprint for TV backlights, WLED strips, Hue Play bars, or any RGB room light.

Built for the [f1_sensor](https://github.com/Nicxe/f1_sensor) HACS integration.

![Pit Wall Live Session](pit-wall-live.png)

## Screenshots

| Replay, Delay, Spoiler Shield & Race Lights | Race & Track Flag Lights Blueprint |
| :---: | :---: |
| ![Settings Drawer & Spoiler Shield](pit-wall-settings-drawer.png) | ![Race & Track Flag Lights](promo-race-lights.jpg) |

## Features

- **Animated Floodlit Circuit Scene:** Day / dusk / night sky matched to real track time, live weather clouds & rain, start gantry lights that count down race week, flag-waving marshal, scrolling Race Control LED ticker, and animated modern F1 cars.
- **Live Timing Tower & Full-Field View:** Shows live top 3 with automatic fallback to `driver_positions` when `top_three` sensors aren't available, plus a one-click **Full field / Top 3** toggle.
- **Live Pirelli Tyre Compounds:** Car sidewalls automatically show each driver's real compound (`Soft` red, `Medium` yellow, `Hard` white, `Inter` green, `Wet` blue).
- **Metric & Imperial Forecast Units:** Automatically respects your Home Assistant system units (`°C / km/h` or `°F / mph`), with an in-card switcher and YAML override.
- **Race-Week Spoiler Shield:**
  - Automatically hides selected sessions and results until a customizable post-race delay (default **48h**, configurable from **6h** to **7d** right in the card UI).
  - Pick exactly what to shield: **Practice**, **Quali**, **Sprint**, **Race**, and/or **Standings**.
  - Master **On / Off** toggle and per-round **Reveal now / Re-hide** buttons (saved per device in `localStorage`).
- **Replay & Live Delay Controls:** Built-in sheet for `f1_sensor` replay playback, TV delay calibration, Live No-Spoiler Mode, and optional **Race Lights** toggle.
- **Companion Automation Blueprint:** Sync TV backlights (HyperHDR / Hyperion / Philips Ambilight) or any RGB/WLED/Hue light to live track flags, Lights Out, Race/Sprint lead changes, and chequered flag celebrations.

---

## Installation

### 1. Prerequisites
Install and configure the **[f1_sensor](https://github.com/Nicxe/f1_sensor)** integration via HACS.

### 2. Install the Card via HACS (Recommended)
1. Open **HACS** → **Frontend** → top-right menu (**⋮**) → **Custom repositories**.
2. Paste `https://github.com/m3rg3d0wn/Pit-Wall` and choose category **Dashboard** (or **Lovelace**).
3. Install **Pit Wall Card (F1)** and reload your browser.

### Manual Installation
1. Copy `pit-wall-card.js` to `/config/www/pit-wall-card.js`.
2. In Home Assistant: **Settings → Dashboards → (⋮) Resources → Add Resource**:
   - **URL:** `/local/pit-wall-card.js`
   - **Resource type:** JavaScript Module

---

## Dashboard Usage

Best displayed in a **Panel** view so the circuit and side panels fill the screen cleanly:

```yaml
type: panel
path: f1
icon: mdi:flag
cards:
  - type: custom:pit-wall-card
```

### Optional Configuration

All `f1_sensor` entities are **auto-discovered automatically** (works with both `sensor.f1_*` and newer prefixed names like `sensor.f1_race_f1_*` with zero YAML, while still respecting any manual entity overrides). You can customize the Spoiler Shield defaults or connect your **Race Lights / TV Backlight**:

```yaml
type: custom:pit-wall-card
title: Pit Wall
temperature_unit: auto        # auto (matches HA system units), F (°F / mph), or C (°C / km/h) — alias: units: metric | imperial
time_format: auto             # auto (follows your HA profile time format), 12h (2:30 pm), or 24h (14:30) — also switchable in the settings drawer
show_full_tower: false        # Show full field timing tower by default during live sessions (also toggleable in UI)
offseason_switch_days: 30     # Keep showing the season finale until N days before next season Round 1 (0 to switch immediately)
spoiler_shield: true          # Default On/Off state for new browsers
spoiler_delay_hours: 48       # Default post-race hide duration (1–168)
spoiler_scope:                # Default categories to shield
  practice: false             # FP1 / FP2 / FP3
  quali: true                 # Qualifying & Sprint Qualifying
  sprint: true                # Sprint
  race: true                  # Race, Podium, Season winner dot
  standings: true             # Championship Standings & Grid cars

# Optional: Race Lights / TV Backlight status pill + On/Off toggle in Replay & delay
lights:
  entity: light.tv_backlight            # Light entity (shows live color pill when active)
  label: TV Backlight                   # Custom pill label (default: "Race Lights")
  toggle: input_boolean.f1_race_lights  # Optional input_boolean or automation to toggle On/Off
  active: input_boolean.f1_race_lights  # Optional boolean indicating effect is currently active
```

---

## Race & Track Flag Lights Setup (TV Backlight / WLED / Hue / Govee)

Sync your TV backlight or any RGB light strip to live Formula 1 sessions — **Yellow / VSC / Safety Car** turns yellow, **Red Flag** (session stopped) turns red, **Green Flag** flashes 5s green, **Lights Out** holds 3s red on Lap 1, **Lead Changes** flash the new leader's team color, and the **Chequered Flag** celebrates in white + the winner's team color before automatically restoring your lights.

### Step 1: Import the Blueprint
[![Open your Home Assistant instance and show the blueprint import dialog with a specific blueprint pre-filled.](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fm3rg3d0wn%2FPit-Wall%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fpit-wall-race-lights.yaml)

Or import manually:
1. In Home Assistant, go to **Settings → Automations & Scenes → Blueprints**.
2. Click **Import Blueprint** (bottom right).
3. Paste `https://github.com/m3rg3d0wn/Pit-Wall/blob/main/blueprints/automation/pit-wall-race-lights.yaml` and click **Preview → Import Blueprint**.

### Step 2: Create the Automation
Click **Create Automation** on **Pit Wall — F1 Race & Track Flag Lights** and fill in:
1. **Race Lights / TV Backlight:** Select your TV LED strip, HyperHDR/Hyperion light entity, WLED strip, Hue Play bars, or any RGB light(s).
2. **TV Power Guard *(optional)*:** Select your TV (`media_player` or power `binary_sensor`) so lights only trigger while your TV is actually on.
3. **Return-to-Normal Behavior:**
   - **Standard RGB / WLED / Hue / Govee:** Choose **Restore previous light state** (snapshots your lights before the session and restores them automatically).
   - **HyperHDR / Hyperion TV Backlight:** Choose **Resume TV capture effect**, set **TV Capture / Idle Effect Name** to `USB Capture` (or your capture effect name), and set **Solid Color Effect Name** to `Solid`.
   - **Philips Ambilight TV:** Choose **Resume TV capture effect**, set **Solid Color Effect Name** to `FOLLOW_COLOR: MANUAL_HUE: Expert`, and set **TV Capture / Idle Effect Name** to `FOLLOW_VIDEO: NATURAL`.
4. **Lead Change Filtering:** **Lead Change Flash — Race & Sprint Only** is enabled by default so Practice and Qualifying don't trigger constant flashes. Turn it off if you want flashes in every session.
5. **Master Enable Toggle *(optional)*:** Leave blank, or create an Input Boolean helper (**Settings → Devices & Services → Helpers → Create Helper → Toggle**, e.g. `F1 Race Lights` → `input_boolean.f1_race_lights`) and select it here.
6. Leave the `f1_sensor` entity fields at their defaults (track status, session status, current session, lap count, and standard/prefixed P1 sensors are **auto-discovered automatically**) and click **Save**.

### Step 3: Add the On/Off Toggle & Color Pill to Pit Wall Card *(optional)*
Add a `lights:` block to your `pit-wall-card` YAML:

```yaml
type: custom:pit-wall-card
lights:
  entity: light.your_tv_leds             # Shows live color pill in header when active
  label: TV Backlight                    # Label for the pill & drawer toggle
  toggle: input_boolean.f1_race_lights   # Or automation.pit_wall_f1_race_track_flag_lights
```

You can now turn your TV LEDs Race Lights **On / Off** directly inside the card's **Replay & delay** drawer!

---

## Complete Home Assistant Motorsport Suite

Love race-day dashboards & synced TV backlights? Check out the full trilogy:

| Series | Dashboard Card & Race Lights Blueprint | Sensor Integration |
| --- | --- | --- |
| **Formula 1** | [**Pit Wall (F1)**](https://github.com/m3rg3d0wn/Pit-Wall) | [`Nicxe/f1_sensor`](https://github.com/Nicxe/f1_sensor) |
| **NASCAR (Cup / Xfinity / Truck)** | [**Pit Road (NASCAR)**](https://github.com/m3rg3d0wn/Pit-Road) | [**`nascar-sensor`**](https://github.com/m3rg3d0wn/nascar-sensor) *(no API key)* |
| **IndyCar (NTT INDYCAR & INDY NXT)** | [**Pit Lane (IndyCar)**](https://github.com/m3rg3d0wn/Pit-Lane) | [**`indycar-sensor`**](https://github.com/m3rg3d0wn/indycar-sensor) *(no API key)* |

---

## Support

Pit Wall is completely free and open-source. If it makes your F1 race weekends more fun and you'd like to support future updates, you can buy me a coffee on Ko-fi:

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/M3rg3d0wn)
[![GitHub Downloads](https://img.shields.io/github/downloads/m3rg3d0wn/Pit-Wall/total?style=for-the-badge&color=E10600&label=Downloads)](https://github.com/m3rg3d0wn/Pit-Wall/releases)

## Disclaimer & Terms of Use

- **Unofficial Community Project:** This is a free, open-source, non-commercial hobbyist card and Blueprint for personal Home Assistant dashboards. It is **not** affiliated with, endorsed by, or sponsored by Formula 1, FIA, Formula One Management (FOM), or Pirelli. All artwork is original vector SVG; all trademarks, team names, and driver names belong to their respective owners.
- **No Data Hosting or Redistribution:** Pit Wall renders entities locally from your Home Assistant instance (e.g., via `f1_sensor`) and does not directly fetch, host, proxy, or redistribute any live telemetry, audio, or video.
- **Third-Party Feed Terms:** Users are solely responsible for complying with the Terms of Use of any third-party integration or data source they connect to Home Assistant.
- **No Warranty:** Provided "as is" under the MIT License; third-party integrations and upstream data sources may change or stop working without notice.
