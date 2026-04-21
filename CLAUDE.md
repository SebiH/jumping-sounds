# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

IMU Sensor Visualizer — a Next.js 16 / React 19 web app for real-time visualization of smartphone inertial measurement unit (IMU) data. Features accelerometer/gyroscope charts, a 3D device orientation canvas, jump detection with physics-based height calculation, and procedural Web Audio API animal sounds triggered by jump size.

## Commands

```bash
pnpm dev        # Start dev server (localhost:3000)
pnpm build      # Production build
pnpm start      # Start production server
pnpm lint       # ESLint
```

## Architecture

The app follows a **hooks-first architecture**: complex logic lives in custom hooks; components are thin consumers of hook state.

### Data flow

```
DeviceMotion / DeviceOrientation browser events
  └─▶ useIMUSensors          — collects samples, manages iOS permission prompts, maintains 100-sample history
        ├─▶ SensorValues      — live X/Y/Z cards
        ├─▶ SensorChart       — Recharts line charts (animation disabled for perf)
        ├─▶ DeviceOrientation3D — canvas 3D rotation (hand-rolled rotation matrices, perspective projection)
        └─▶ useJumpDetection   — freefall (<0.4 G) → landing (>1.3 G) detection; h = ½g(t/2)²
              └─▶ useAnimalSounds — Web Audio API synthesis; sound parameters scale with jump height
```

`IMUDashboard` (`components/imu-dashboard.tsx`) is the single orchestrator rendered by `app/page.tsx`.

### Key hooks

| Hook | File | Purpose |
|---|---|---|
| `useIMUSensors` | `hooks/use-imu-sensors.ts` | Wraps `devicemotion` / `deviceorientation` APIs; handles iOS 13+ permission flow |
| `useJumpDetection` | `hooks/use-jump-detection.ts` | Jump physics; stores last 20 jumps |
| `useAnimalSounds` | `hooks/use-animal-sounds.ts` | Procedural synthesis for frog/duck/dog/cat; iOS audio keepalive (silent 20 Hz oscillator every 5 s) |
| `useWakeLock` | `hooks/use-wake-lock.ts` | Screen Wake Lock API to prevent sleep during recording |

### UI components

`components/ui/` contains 60+ pre-built **shadcn/ui** components (style: `new-york`, base color: `neutral`). Add new shadcn components with:

```bash
pnpm dlx shadcn@latest add <component-name>
```

### Styling

- Tailwind CSS v4 via PostCSS
- CSS custom properties use the `oklch()` color space
- Light/dark mode via `next-themes` (`ThemeProvider` wraps the app in `app/layout.tsx`)
- Global styles: `app/globals.css`; fonts: Geist / Geist Mono

## Notable constraints

- All sensor-reading components must be **client components** (`"use client"`) — browser APIs are not available server-side.
- `next.config.mjs` sets `typescript.ignoreBuildErrors: true` and disables image optimization.
- iOS requires an explicit user gesture to unlock `AudioContext` and to request `DeviceMotion` permissions — preserve these unlock patterns when modifying audio or sensor code.
