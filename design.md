---
version: "alpha"
name: "Cassette Futurism"
description: "Cassette futurism design system for the Naaz Harness web workspace."
colors:
  primary: "#33FF00"
  secondary: "#D2B48C"
  tertiary: "#333333"
  neutral: "#FFB000"
  surface: "#CC0000"
  accent: "#999999"
  background: "#1B2838"
  offWhite: "#E8E0D0"
typography:
  display:
    fontFamily: VT323
    fontSize: "clamp(2.5rem, 5vw, 4rem)"
    fontWeight: 700
  body:
    fontFamily: VT323
    fontSize: "1rem"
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
  maxWidth: 1280px
  mobileBreakpoint: 768px
  radius: 8px
---
# Naaz Harness — Cassette Futurism

## Visual direction
A professional, instrument-panel-inspired AI engineering workspace drawing on 1970s–1980s analog computing. The interface should feel engineered, tactile, legible and dependable—not like a novelty terminal.

## Color tokens
- CRT green (#33FF00): primary actions, active indicators and focused states.
- Warm beige (#D2B48C): primary text and secondary surfaces.
- Charcoal (#333333): panels and structural surfaces.
- Phosphor amber (#FFB000): status, metadata and attention.
- Tape red (#CC0000): destructive/error states only.
- Static grey (#999999): muted labels and borders.
- Deep navy (#1B2838): application background.
- Off-white (#E8E0D0): high-contrast text and surfaces.

## Typography
- VT323 for display, headings, navigation, labels and readable interface copy.
- JetBrains Mono for code, IDs, timestamps, technical metadata and terminal output.
- Body copy uses generous line-height and readable measure; avoid tiny retro text.

## Layout
- Center content within 1280px with responsive side padding.
- Persistent left workspace navigation and compact top status bar.
- Asymmetric dashboard compositions; avoid three equal feature columns.
- Below 768px, collapse the sidebar and stack multi-column panels without horizontal overflow.
- Use a 100dvh minimum, not a fixed viewport-height layout.

## Surfaces and controls
- 8px corner radius, chunky 1px/2px borders, layered charcoal panels.
- Primary buttons use CRT green with dark text; secondary buttons use outlined beige/grey.
- Inputs have labels above them, clear focus rings and semantic error text.
- Use clear disabled, loading, connected and disconnected states.
- Preserve all existing Harness workflows and API behavior.

## Analog details
- Very subtle CRT scanlines and phosphor edge highlights.
- Restrained VHS tracking band, tape-reel details and command-line accents.
- Motion uses opacity and transforms only; respect reduced-motion preferences.
- Keep decorative effects low-contrast so they never interfere with reading.

## Accessibility and responsive behavior
- Keyboard-visible focus states, semantic controls and sufficient contrast.
- No emoji in interface controls; use Lucide icons.
- No pure black, no horizontal page overflow and no layout-jumping animation.
