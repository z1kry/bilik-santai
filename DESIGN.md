# BilikSantai — DESIGN.md

Design direction for the BilikSantai website shell (Landing Page, Hero TV Preview, Join Room Modal, Host Lobby, QR Card, Round Results, and Player Waiting Lobby).

## Design Read & Liveliness Dials

Reading this as: Local multiplayer living-room party platform landing and lobby shell for friends and families gathering around a TV or laptop, in a bright **Neo-Electric Sky** tactile arcade style, dial **ENERGY 2 / RHYTHM 3 / MOTION 1**.

- **Dial:** `ENERGY 2 / RHYTHM 3 / MOTION 1`
- **Owner Direction Override (R-37):** Following the initial antislop shell redesign (`d6231aa`), the product owner explicitly requested reverting the **palette**, **dot-grid background (`.bg-dots`)**, and **typography styling** back to the original Neo-Electric Sky design (`3e15fb6`), while keeping every antislop structural, media, copy, and accessibility improvement.
  - **R-07 override kept:** `.bg-dots` radial dot grid restored as BilikSantai's arcade mat backdrop.
  - **R-29 override kept:** Multi-accent Neo-Electric Sky palette (`#FF7A1A` Tangerine, `#00D4FF` Cyan, `#FFC83D` Mango, `#FF4D6D` Coral / `#DC2626` high-contrast action red) restored to preserve brand recognition across buttons, highlights, and lobby alerts.
  - **R-06 override kept:** `Fredoka` + `Plus Jakarta Sans` paired with bold uppercase tracked arcade labels on functional field/section metadata.
- **Focal Point per Screen:**
  - Landing Page: Real-gameplay 16:9 TV preview stage paired with the tilted cyan `Phones` headline accent and `Create Room (Host)` CTA.
  - Host Lobby: Active room QR code + 6-digit code and the `Start Round` action bar.
  - Player Waiting Lobby: Live avatar customization and upcoming game status.
- **Identity Motif:** Tactile neo-print ink borders (`2px solid #0F172A`) paired with selective hard offset elevation (`4px 4px 0 #0F172A`) reserved strictly for focal interactive surfaces (TV stage, primary CTA, modals, QR code, and `Phones` highlight badge).

## Palette (Original Neo-Electric Sky — Owner Override)

| Role | Token | Hex | Reason |
| --- | --- | --- | --- |
| Core Surface (Canvas) | `--bg-sky` | `#EEF6FF` | Bright daytime living-room sky backdrop layered with subtle `.bg-dots` texture. |
| Core Surface (Card) | `--surface` | `#FFFFFF` | Clean high-contrast resting ground for readable copy and game listings. |
| Core Surface (Muted) | `--surface-soft` | `#F8FBFF` | Subtle tonal tint for QR card, modals, and secondary lobby surfaces. |
| Core Ink (Primary) | `--ink` | `#0F172A` | Sharp high-contrast borders and primary copy (`>14:1` on white/sky). |
| Core Ink (Secondary) | `--ink-muted` | `#334155` | Supporting metadata and descriptions (`>8.5:1` WCAG AAA contrast on white/sky). |
| Primary Action Accent | `--tangerine` | `#FF7A1A` | Marks primary actions (`Create Room`, `Start Round`, `Play Again`, active tabs/filters, `SFX On` icon). |
| Secondary Arcade Accent | `--cyan` | `#00D4FF` | Highlights `Phones` in the H1, `Join Room` navbar CTA, `Phone Vote`, `Vote Next Game`, and live TV preview header text on dark bezel. |
| Status / Invite Accent | `--mango` | `#FFC83D` | Marks room tags (`HOST ROOM`), `Copy Invite Link`, live voting panel, `Flip` control, and paused overlay. |
| Alert Accent | `--coral` | `#FF4D6D` | Soft tinted validation alert surfaces (`bg-[#FF4D6D]/20 text-[#991B1B]`). Close Room uses `#DC2626` with white text (`4.83:1` WCAG AA). |
| Focus Outline | `--focus-blue` | `#0369A1` | Accessible keyboard `:focus-visible` outlines. |

## Typography

- **Display (`Fredoka`):** Chunky, friendly geometric display font reflecting living-room party playfulness without sacrificing legibility across a room on TV screens.
- **Body (`Plus Jakarta Sans`):** Clean geometric sans for rules, room codes, and scannable catalog descriptions.
- **Arcade Metadata Labels:** `text-[11px]` or `text-xs`, `font-extrabold uppercase tracking-wider` on field labels, rules headings, and lobby metadata per owner override (`R-06`).
- **Rules Kept:** Zero em dashes (`—`), no Sparkle eyebrow pill above H1, no fake macOS dots, and no decorative emojis scattered through tabs or headings.

## Radius & Elevation Hierarchy

- **Stage / Modal frames:** `16px` (`rounded-2xl`) with `3px solid #0F172A` + `5px 5px 0 #0F172A` offset shadow.
- **Primary buttons & Resting cards:** `12px` (`rounded-xl`); resting cards sit flat (`2px solid #0F172A`, no shadow), while primary CTA buttons lift with `4px 4px 0 #0F172A`.
- **Inputs, tabs & filter buttons:** `8px` (`rounded-lg`), `>= 44px` minimum tap height on mobile controls.
- **Compact metadata tags:** `6px` (`rounded-md`), never capsule glow badges.

## Accessibility & Motion

- Keyboard navigable (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape` on all dialogs) with visible `:focus-visible` outlines (`2.5px solid #0369A1`, `outline-offset: 2px`).
- Native `<button>` / `<a href>` semantics, explicit `<label htmlFor>` on inputs, and `cursor: pointer` / `cursor: not-allowed` in base CSS.
- `MOTION 1`: tactile press/hover feedback only; full `@media (prefers-reduced-motion: reduce)` support and automatic pause on Hero preview video when reduced motion is preferred.
