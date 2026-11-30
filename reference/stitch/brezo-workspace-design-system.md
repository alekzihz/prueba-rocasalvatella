---
name: "Brezo Workspace"
description: "Matte industrial dark-mode enterprise SaaS design system for Brezo Logística S.A. procurement and AI contract intelligence."
---

## Overview

Brezo Workspace is an internal enterprise procurement and contract intelligence platform for **Brezo Logística S.A.**, paired with its AI assistant **Brezo Intelligence**.

The visual language is **Industrial Minimalism** inspired by modern enterprise tools like Linear: matte, muted, opaque, and desaturated dark surfaces; crisp hairline borders; clear, bright headings (`#F1F3EE`); generous 8px-grid spacing; and subtle 150–250ms micro-interactions. The interface communicates operational precision, auditability, and calm authority.

**Strict Negative Constraints:**
- Never use neon colors, glowing blobs, glassmorphism (`backdrop-blur`), or decorative gradients.
- Never use pure `#000000` black or pure `#FFFFFF` white.
- Never use continuous decorative animations or pulsing dots that signify nothing.
- All visible UI copy must be in Spanish.

## Colors

The palette is anchored in deep matte forest-slate neutrals (`#171D1B`, `#222B27`, `#2C3631`) with a desaturated sage primary accent (`#A4B5A0`) and a muted plum-lavender AI surface/accent pair (`#29262E` / `#B2A0B7`) reserved exclusively for **Brezo Intelligence** interactions. Semantic status colors (`#86B59A`, `#D4B477`, `#CE8D8D`, `#8FA9C5`) are used strictly to communicate state, never decoratively.

```yaml
colors:
  background: "#171D1B"
  on-background: "#F1F3EE"
  surface: "#222B27"
  on-surface: "#F1F3EE"
  surface-elevated: "#2C3631"
  on-surface-elevated: "#F1F3EE"
  surface-hover: "#323D37"
  border: "#39443E"
  border-subtle: "#2D3732"
  text-primary: "#F1F3EE"
  text-secondary: "#A4ADA7"
  text-muted: "#959F99"
  primary: "#A4B5A0"
  on-primary: "#171D1B"
  primary-hover: "#B4C4B0"
  primary-muted: "#2A352E"
  on-primary-muted: "#A4B5A0"
  secondary: "#708B79"
  on-secondary: "#171D1B"
  ai-accent: "#B2A0B7"
  on-ai-accent: "#171D1B"
  ai-surface: "#29262E"
  on-ai-surface: "#F1F3EE"
  ai-border: "#3F3A47"
  success: "#86B59A"
  on-success: "#171D1B"
  success-surface: "#1E2C25"
  warning: "#D4B477"
  on-warning: "#171D1B"
  warning-surface: "#2E281D"
  error: "#CE8D8D"
  on-error: "#171D1B"
  error-surface: "#2E2020"
  info: "#8FA9C5"
  on-info: "#171D1B"
  info-surface: "#1F2832"
```

## Typography

A three-family technical hierarchy: **Manrope** (weights 600 and 700) for clear, bright headings; **Inter** (weights 400 and 500) for body copy, navigation, and controls; and **JetBrains Mono** for contract IDs, CIFs, amounts, dates, and ERP identifiers with `tabular-nums`.

Icons: Lucide

```yaml
typography:
  headline-lg:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Manrope"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Manrope"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 19px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop-first enterprise application shell built on a strict **8px grid** (with a 4px half-step for tight icon/label alignment). The persistent collapsible left sidebar (`240px` expanded, `68px` collapsed) pairs with a `56px` top navigation bar containing breadcrumbs, authenticated user info, role badge (`Solicitante`, `Comprador`, or `Legal`), and logout action. Main content uses generous padding (`24px`–`32px`) and responsive CSS Grid layouts that collapse cleanly on narrower viewports.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
```

## Elevation & Depth

Hierarchy is established through **tonal layering** and **1px hairline borders** (`#39443E`) rather than drop shadows. Base canvas (`#171D1B`) supports primary surfaces (`#222B27`), which support elevated surfaces (`#2C3631`) for dropdowns, drawers, modals, and active states. Shadows are omitted on standard cards and reserved only for floating overlays if needed.

## Shapes

Controlled, industrial corner radii between `8px` and `12px`. Inputs, buttons, badges, and table rows use `8px` (`DEFAULT`); cards, panels, modals, and drawers use `12px` (`lg`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, functional, and strictly between `150ms` and `250ms`. Only `transform`, `opacity`, and `color`/`background-color`/`border-color` are animated. All animations respect `@media (prefers-reduced-motion: reduce)`.

```yaml
motion:
  interactive:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  panel-transition:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, operational, and precise in Spanish (Castilian enterprise register). No marketing fluff or exclamation marks.
- **Capitalisation:** Sentence case for all headings, navigation items, buttons, and table headers (e.g., *Control operativo*, *Gestión de contratos*, *Solicitudes de compra*).
- **Terminology:** Consistent domain terms: *Solicitud de compra*, *Contrato*, *Centro de coste*, *Importe anual sin IVA*, *Brezo Intelligence*.
- **Numbers & Dates:** European Spanish formatting (`142.500,00 €`, `15/03/2026`, `B-84920145`) rendered in `JetBrains Mono` with `tabular-nums`.
- **States:** Distinguish clearly between missing data (*No especificado en el documento*) and extraction/validation errors (*Error de extracción — revisar PDF*).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
