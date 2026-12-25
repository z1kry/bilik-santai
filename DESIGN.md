# BilikSantai — DESIGN.md

Design direction for the BilikSantai website shell (Landing Page, Hero TV Preview, Join Room Modal, Host Lobby, QR Card, Round Results, and Player Waiting Lobby).

## Design Read & Liveliness Dials

Reading this as: Local multiplayer living-room party platform landing and lobby shell for friends and families gathering around a TV or laptop, in a bright tactile neo-print arcade style, dial **ENERGY 2 / RHYTHM 3 / MOTION 1**.

- **Dial:** `ENERGY 2 / RHYTHM 3 / MOTION 1`
- **Focal Point per Screen:**
  - Landing Page: Real-gameplay 16:9 TV preview stage paired with the `Create Room (Host)` CTA.
  - Host Lobby: Active room QR code + 6-digit code and the `Start Round` action bar.
  - Player Waiting Lobby: Live avatar customization and upcoming game status.
- **Identity Motif:** Tactile neo-print ink borders (`2px solid #0F172A`) paired with selective hard offset elevation (`4px 4px 0 #0F172A`) reserved strictly for focal interactive surfaces (TV stage, primary CTA, modals, QR code).

## Palette (2 Core Colors + 1 Deliberate Accent)

| Role | Token | Hex | Reason |
| --- | --- | --- | --- |
| Core Surface (Canvas) | `--bg-sky` | `#EEF6FF` | Warm, inviting living-room daytime sky surface with zero decorative dot-grid noise. |
| Core Surface (Card) | `--surface` | `#FFFFFF` | Clean high-contrast resting ground for readable copy and game listings. |
| Core Surface (Muted) | `--surface-soft` | `#F8FBFF` | Subtle tonal separation for paired sections and modal interiors without nested box clutter. |
| Core Ink (Primary) | `--ink` | `#0F172A` | Sharp high-contrast borders and primary copy (`>14:1` on white/sky). |
| Core Ink (Secondary) | `--ink-muted` | `#334155` | Supporting metadata and descriptions (`>8.5:1` WCAG AAA contrast on white/sky). |
| Single Deliberate Accent | `--tangerine` | `#FF7A1A` | Marks primary actions (`Create Room`, `Start Round`, `Join Room`, active tabs/filters) only; never smeared across every badge or icon. |
| Focus / Secondary Tone | `--focus-blue` | `#0369A1` | Accessible keyboard `:focus-visible` outlines and secondary status highlights. |

## Typography

- **Display (`Fredoka`):** Chunky, friendly geometric display font reflecting living-room party playfulness without sacrificing legibility across a room on TV screens.
- **Body (`Plus Jakarta Sans`):** Clean, neutral geometric sans for rules, room codes, and scannable catalog descriptions.
- **Rules:** No em dashes (`—`), no decorative uppercase wide-tracked eyebrows above H1, and no decorative emoji scattered across UI copy, headings, or tabs.

## Radius & Elevation Hierarchy

- **Stage / Modal frames:** `16px` (`rounded-2xl`) with `3px solid #0F172A` + `5px 5px 0 #0F172A` offset shadow.
- **Primary buttons & Resting cards:** `12px` (`rounded-xl`); resting cards sit flat (`2px solid #0F172A`, no shadow), while primary CTA buttons lift with `4px 4px 0 #0F172A`.
- **Inputs, tabs & filter buttons:** `8px` (`rounded-lg`), `>= 44px` minimum tap height on mobile controls.
- **Compact metadata tags:** `6px` (`rounded-md`), never pill-shaped capsules with dots or glows.

## Accessibility & Motion

- Keyboard navigable (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape` on all dialogs) with visible `:focus-visible` outlines (`2.5px solid #0369A1`, `outline-offset: 2px`).
- Native `<button>` / `<a href>` semantics, explicit `<label htmlFor>` on inputs, and `cursor: pointer` / `cursor: not-allowed` in base CSS.
- `MOTION 1`: tactile press/hover feedback only; full `@media (prefers-reduced-motion: reduce)` support and automatic pause on Hero preview video when reduced motion is preferred.
