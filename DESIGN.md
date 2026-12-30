---
name: FoodTaste
description: A quiet food diary where the photo and one big score answer "should I order this".
colors:
  background: "#f6f5f2"
  surface: "#ffffff"
  border: "#dedbd5"
  text: "#1b1a18"
  text-muted: "#5e5a53"
  accent: "#a64a08"
  on-accent: "#ffffff"
  success: "#1e6b34"
  danger: "#b3261e"
  on-photo: "#ffffff"
  scrim: "#000000c7"
  dark-background: "#171614"
  dark-surface: "#24221f"
  dark-border: "#3a3733"
  dark-text: "#eeebe5"
  dark-text-muted: "#b6b1a8"
  dark-accent: "#ee8a3a"
  dark-on-accent: "#171614"
  dark-success: "#86cf98"
  dark-danger: "#f2938c"
typography:
  display:
    fontFamily: "Noto Serif Georgian, serif"
    fontSize: "11rem"
    fontWeight: 700
    lineHeight: 0.9
    fontFeature: "tnum"
  headline:
    fontFamily: "Noto Serif Georgian, Noto Sans Georgian, serif"
    fontSize: "6rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Noto Serif Georgian, Noto Sans Georgian, serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  section:
    fontFamily: "Noto Serif Georgian, Noto Sans Georgian, serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.2
  item:
    fontFamily: "Noto Serif Georgian, serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Noto Sans Georgian, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Noto Sans Georgian, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "4px"
  md: "8px"
  lg: "16px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  ms: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
  xxxl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.pill}"
    padding: "8px 24px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "8px 24px"
    height: "48px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
    height: "48px"
  chip:
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
  chip-current:
    backgroundColor: "{colors.text}"
    textColor: "{colors.background}"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "24px"
---

# Design System: FoodTaste

## Overview

**Creative North Star: "The photo diary"**

Warm-neutral ground in both themes, one orange accent, large rounded photos and large serif scores. A dish, its score, the number of ratings and its price are read at a glance. It is a diary, not a delivery app: the page is not a wall of cards.

Source of truth for values is `packages/tokens/src` (primitives, semantic, css). Web uses the generated CSS variables through CSS Modules.

**Key Characteristics:**
- The photo is the stage; name and score stand on it over a bottom scrim.
- Flat surfaces separated by hairline rules and tone, not shadows.
- Phones and desktop are each laid out on purpose.
- Georgian and English are equal.

## Colors

Warm stone neutrals with a single orange. The `dark-` tokens are the dark theme's values for the same names.

### Primary
- **Orange** (`accent`): primary action, scores in lists, links, focus ring, selection, meters and score bars, distances.

### Neutral
- **Ground** (`background`) and **Raised** (`surface`): page, then inputs, panels, the phone tab bar, photo placeholders.
- **Hairline** (`border`): 1px rules and control outlines.
- **Ink** (`text`) and **Muted ink** (`text-muted`): words, then metadata. An ink fill with ground-coloured text marks the current choice in chips, segments, tabs and the language switch.

### Status and photo
- **Success** and **Danger** (`success`, `danger`): notices, alerts, field errors, closed places.
- **On photo** and **Scrim** (`on-photo`, `scrim`): the same in both themes; words over pictures sit on a transparent-to-scrim gradient.

### Named Rules

**The One Orange Rule.** Orange is the only accent; success and danger are status, not decoration.

**The Two Themes Rule.** The system setting decides unless the reader picked a theme; then `data-theme` on `<html>`, read from a cookie, wins. Every colour is a semantic token so both themes follow.

## Typography

**Display Font:** Noto Serif Georgian
**Body Font:** Noto Sans Georgian (with system-ui)

Both load Georgian and Latin subsets through `next/font`.

### Hierarchy
- **Display** (up to 11rem, 0.9, tabular figures): the one score on a dish, place or log page.
- **Headline** (up to 6rem, fluid with `clamp`): the dish or place name on its photo. The home headline stops at 5rem.
- **Title** (1.75rem to 2.75rem, fluid): the page heading on form and list pages.
- **Section** (1.75rem): headings inside a page.
- **Item** (1.25rem, 700): dish and place names in lists and cards.
- **Body** (1rem, 1.5): running text; review text is set in the serif, at 1.25rem or larger, about 65ch in lists.
- **Label** (0.875rem): metadata, hints, field labels (700).

### Named Rules

**The Names and Scores Rule.** Names, scores, headings, prices and what a person wrote are serif. Controls and metadata are sans. Numbers that compare use tabular figures.

**The Heading Order Rule.** Section headings are smaller than the page title and larger than item titles. The dish page's three verdict labels (price, worth it, spread) are the built exception: muted 1rem sans over a large value.

## Layout

Phones first; one main breakpoint at `60rem`. Forms and short text use one column of `32rem`; lists and pictures use `80rem`; a single log reads in `48rem`. Gutters are `md` on phones and `xxxl` on desktop. Spacing comes from the `xs` to `xxxl` scale.

- **Navigation:** a fixed bottom bar with icons and short words on phones; a row in the header on desktop.
- **Heroes:** edge to edge, name left and score right on desktop, wrapping on phones.
- **Card grid:** `repeat(auto-fill, minmax(min(100%, 17rem), 1fr))`, gap `lg`.
- **Form with map:** two columns (5fr, 7fr) on desktop, stacked on phones.

### Named Rules

**The Rows Not Cards Rule.** Reviews, diary entries, places, nearby results and branches are rows under hairline rules. Do not give each row a panel.

**The Photo Or Row Rule.** A dish with a photo is a picture card in a grid. A dish without one gets no fake picture: name and score under a top rule. Home and city pages put the two in separate grids.

**The Three Ratings Rule.** An average is shown, and a dish is called highest rated, only with 3 or more ratings. Below that, say how many ratings there are. The API enforces it.

## Elevation & Depth

Flat. Depth comes from the ground and surface tones, hairline rules, photo scrims and sticky bars (diary month headings, the save button after a score is chosen, the nearby map).

### Shadow Vocabulary
- **Focused field** (`box-shadow: 0 2px 0 0 var(--color-accent), 0 0 0 1px var(--color-accent)`): the focus mark of text inputs, not a lift. Invalid fields use a 1px danger ring.

## Shapes

`lg` (16px) for photos, panels, maps, score tiles and empty states; `md` (8px) for inputs, thumbnails and alerts; `sm` (4px) for badges; `pill` for buttons, chips, segments and tabs. Full-width hero photos are square-edged. Borders are 1px; dashed only for empty states and the photo drop area.

## Components

### Buttons
Pill, bold, at least 48px high. Primary is orange; secondary is surface with a hairline border; danger is filled, or outlined for the first reversible step. Hover brightens, press scales to 0.98, disabled is 60% opacity, busy shows a turning ring before the label. Quiet buttons are muted text that underlines on hover.

### Chips and segmented controls
Pill outlines for filters, scrolling sideways on phones. The current one is filled with ink. Segmented controls are native radios joined in one pill.

### Inputs
Surface fill, hairline border, `md` corners, label above in bold small text, error then hint below. Hover darkens the border; focus turns it orange; invalid turns it danger with a faint tint.

### Cards and rows
Dish card: 4:3 photo, serif name, orange score at the right, ratings count and price or distance under it. The whole card is one link, lifting `xs` on hover. Place rows carry a 4.5rem square photo at the end. Panels group one job and are never one per list row.

### Navigation
Muted items; the current one is ink (with a surface pill on desktop). "Rate" is orange on phones and the only filled control in the desktop bar.

### Score picker (signature)
Ten square tiles, five to a row. Tiles below the choice take a light orange tint, the chosen one fills, and a large orange readout shows the number.

### Score spread (signature)
Ten SVG bars with a number under each; empty scores keep a thin grey foot. Drawn in SVG because the script policy forbids style attributes.

### Icons
One inline SVG line set, 1.8 stroke, round caps, always beside words or inside a named control.

### Motion
Durations 120, 220 and 800ms with `cubic-bezier(0.2, 0.8, 0.2, 1)`. Reduced motion turns all animation and transitions off.

### Named Rules

**The One Arrival Rule.** The only arrival motion is the page transition (old fades, new rises `sm`). Links typed `filter` skip it. Everything else moves only in response to a press, hover or state change. No scroll-reveal.

## Do's and Don'ts

### Do:
- **Do** use semantic variables (`var(--color-text)`, `var(--space-md)`); add a value to `packages/tokens` when one is missing.
- **Do** show how many ratings stand behind every average.
- **Do** put all visible text in both `ka.json` and `en.json`.
- **Do** compose every class needed: a CSS `composes` chain stops after one step in Turbopack.
- **Do** carry data-driven sizes in SVG attributes or native elements such as `meter`.
- **Do** record where any picture came from. The app ships no raster assets of its own; photos are user uploads. The local demo photos in `.data/demo-photos` are gitignored stand-ins, with sources listed in `SOURCES.txt` there; their licences have not been independently verified.

### Don't:
- **Don't** use inline `style=` attributes; the content security policy blocks them.
- **Don't** fade content in on scroll, or animate anything on arrival beyond the page transition.
- **Don't** wrap list rows in panels.
- **Don't** add a second accent.
- **Don't** invent a picture for a dish that has none.
