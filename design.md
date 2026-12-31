---
version: "2.0"
name: "Naaz Modern Workspace"
description: "Premium, calm and accessible AI workspace design system for Naaz Harness 2.0."
colors:
  primary: "#75E5D0"
  secondary: "#A9BAFF"
  tertiary: "#151F30"
  neutral: "#8C9BB3"
  surface: "#101827"
  accent: "#75E5D0"
  background: "#090D16"
  offWhite: "#EDF3FF"
typography:
  display:
    fontFamily: Space Grotesk
    fontSize: "clamp(2.25rem, 5vw, 3.875rem)"
    fontWeight: 700
  body:
    fontFamily: DM Sans
    fontSize: "0.875rem"
    fontWeight: 400
  technical:
    fontFamily: JetBrains Mono
    fontSize: "0.75rem"
    fontWeight: 400
spacing:
  sm: 4px
  md: 8px
  lg: 16px
layout:
  maxWidth: 1440px
  mobileBreakpoint: 680px
  radius: 15px
---
# Naaz Harness 2.0 — Modern Workspace

## Visual direction
A premium, calm AI workspace: deep graphite/navy surfaces, warm high-contrast typography, soft teal and periwinkle accents, subtle glass layers and deliberate spacing. The product should feel focused, trustworthy and fast rather than retro or terminal-themed.

## Brand and logo
- Use the existing Naaz Harness emblem from `apps/web/public/naaz-harness-mark.png`; do not substitute a third-party logo.
- Present the emblem in a refined rounded-square frame with a soft teal aura, thin inner ring and restrained shadow.
- Pair it with a custom "Naaz Harness" wordmark using Space Grotesk; accent "Harness" with the teal brand color.
- Use the same emblem and clearspace in the sidebar and welcome hero.
- Keep the original source artwork intact; visual enhancement is done through framing, sizing, contrast and lighting so the recognizable mark is preserved.
- Use Naaz naming in the interface and keep third-party attributions in About/Credits.

## Color tokens
- Background: #090D16.
- Primary surface: #101827.
- Raised surface: #151F30.
- Main text: #EDF3FF.
- Muted text: #8C9BB3.
- Teal accent: #75E5D0.
- Periwinkle secondary accent: #A9BAFF.
- Error/destructive: #FF7189.

## Typography
- Space Grotesk for product wordmark and headings.
- DM Sans for body copy, navigation, labels and controls.
- JetBrains Mono for code and technical output only.
- Avoid tiny text and all-caps paragraphs; use uppercase only for short metadata labels.

## Layout
- Persistent workspace sidebar with clear active navigation and a compact top status bar.
- Main canvas centered at 1440px, responsive with generous spacing.
- Chat uses a wide, readable message column and a distinct composer surface.
- Feature pages use responsive cards with consistent 15px radii and subtle borders.
- Below 680px, stack multi-column content and keep all controls reachable without horizontal overflow.

## Surfaces and motion
- Use low-contrast borders, layered navy surfaces and restrained backdrop blur.
- Teal gradient is reserved for primary actions and active status.
- Prefer subtle hover lift and short opacity/transform transitions.
- Respect `prefers-reduced-motion`; no scanlines, VHS tracking or noisy textures.

## Accessibility
- Keep keyboard focus visible and semantic controls labeled.
- Preserve sufficient contrast and readable font sizes.
- Never use color alone to communicate status.
- Keep reduced-motion behavior and responsive layouts in the shared design system.

## Implementation notes
- `apps/web/src/redesign.css` is loaded after the legacy stylesheet so the 2.0 tokens and components take precedence.
- `apps/web/public/naaz-harness-mark.png` remains the single source for the Naaz emblem.
- Existing API calls, page state and desktop updater interactions remain in the existing React application; this redesign changes presentation, not backend contracts.
