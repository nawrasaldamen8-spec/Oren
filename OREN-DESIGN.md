---
version: alpha
name: VS Code Dark Web
description: A dark, utility-first developer interface with crisp amber-copper accents and restrained chrome.
colors:
  primary: "#d97757"
  primary-60: "#b55d42"
  primary-70: "#e2886b"
  primary-80: "#f0a890"
  secondary: "#3c3c3c"
  tertiary: "#f3c6b6"
  neutral: "#1f1f1f"
  surface: "#252526"
  surface-2: "#2d2d2d"
  on-surface: "#cccccc"
  on-surface-strong: "#e8ebed"
  border: "#374151"
  error: "#d16969"
  inverse: "#ffffff"
typography:
  headline-display:
    fontFamily: system-ui
    fontSize: 31px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0px
  headline-lg:
    fontFamily: system-ui
    fontSize: 26px
    fontWeight: 600
    lineHeight: 31px
    letterSpacing: 0px
  headline-md:
    fontFamily: system-ui
    fontSize: 23px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  headline-sm:
    fontFamily: system-ui
    fontSize: 20px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: system-ui
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  body-md:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  label-lg:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  label-md:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
  label-sm:
    fontFamily: Times New Roman
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  code-md:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
rounded:
  none: 0px
  sm: 4px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
spacing:
  xs: 2px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 18px
  margin: 30px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.inverse}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 4px 8px
    height: 26px
  button-primary-hover:
    backgroundColor: "{colors.primary-70}"
    textColor: "{colors.inverse}"
    rounded: "{rounded.sm}"
  button-secondary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.inverse}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 4px 8px
    height: 26px
  button-link:
    backgroundColor: "transparent"
    textColor: "{colors.primary-80}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.none}"
    padding: 0px
  card:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 16px
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    padding: 4px 8px
  sidebar-panel:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.none}"
    padding: 16px
---

# VS Code Dark Web

## Overview

This interface is utilitarian, compact, and purpose-built for developers rather than broad consumer delight. The visual tone is calm and technical, with a strong dark canvas, subtle separators, and warm copper-amber accents that guide attention without adding visual noise. Overall density is moderate to high, but the layout stays readable through clear hierarchy and generous negative space in the main welcome pane.

## Colors

- **Primary (#d97757):** The core action copper-amber used for buttons, links, and emphasis. It communicates interactivity clearly and consistently across the UI.
- **Primary dark variants (#b55d42, #e2886b, #f0a890):** Support states and hierarchy for links, hover moments, and brighter accents. These tones keep the system coherent while allowing more contrast when needed.
- **Secondary (#3c3c3c):** A muted charcoal used for cards, panel surfaces, and tonal separation inside the dark theme. It helps create structure without introducing heavy contrast.
- **Neutral / background (#1f1f1f):** The main page canvas and shell background. This deep gray-black establishes the editor-like atmosphere and reduces glare.
- **Surface (#252526) and surface-2 (#2d2d2d):** Slightly lifted dark surfaces for nested panels, tabs, and content blocks. They provide layering while staying close to the background family.
- **On-surface (#cccccc) and on-surface-strong (#e8ebed):** Primary and stronger text colors used for readable content, headings, and utility chrome. They preserve legibility on the dark background without using pure white everywhere.
- **Border (#374151):** A restrained divider color for cards, panels, and input outlines. Borders do most of the work that shadows would typically do in a flatter dark UI.
- **Inverse (#ffffff):** Reserved for text and glyphs on primary copper-amber buttons where maximum clarity is needed.
- **Error (#d16969):** A subdued alert tone for destructive or problematic states, designed to fit the same low-glare palette.

## Typography

The system is driven by `system-ui` for most text, which keeps the interface native, fast, and familiar. Headings use semibold weights and a tight size ladder: large page titles, medium section titles, and smaller subheads all feel functional rather than editorial.

Body text stays at 16px with a comfortable 24px line height, which matches the developer-tool feel of the product and keeps long instructional copy readable. Labels and controls use smaller 12px text for compactness, while links and small actions remain lightweight and unobtrusive. The UI does not rely on uppercase or aggressive letter spacing; clarity comes from weight, placement, and color, not typographic theatrics.

## Layout & Spacing

The layout follows a fixed-app-shell pattern: a narrow left navigation sidebar, a top utility bar, and a wide central workspace. Content in the main panel is left aligned and organized into clear columns or groups rather than centered marketing-style blocks. This makes the experience feel like an editor workspace first and a landing page second.

Spacing is disciplined and modular, using a small rhythm for controls and a larger jump for section separation. The observed scale emphasizes compact internal spacing around buttons and list items, with broader margins in the main canvas so the welcome content has room to breathe. Cards and panels typically use 16px internal padding, while larger outer spacing lands in the 24px to 32px range.

## Elevation & Depth

The UI is intentionally flat. Hierarchy is created primarily through tonal differences, borders, and typography rather than heavy shadows or floating layers. Subtle 1px outlines and slightly lighter surfaces separate panels, cards, and tabs while preserving the minimal, software-tool aesthetic.

When depth is needed, it comes from contrast between the sidebar, the main editor area, and inset elements like cards or inputs. This keeps the interface visually stable and reduces distraction during extended use.

## Shapes

The shape language is modest and practical. Most interactive elements use small radii around 4px, with panels and cards at 8px to soften the dense dark surfaces without making the UI feel playful. Large, pill-like shapes are not a dominant motif; the design stays more architectural than rounded.

## Components

Buttons are compact, rectangular, and highly consistent. `button-primary` and `button-secondary` both use the same copper-amber fill, white text, 4px radius, and compact 4px 8px padding, with a minimum height around 26px. These buttons are meant for strong calls to action in the sidebar and onboarding areas. Hover states should brighten slightly using `button-primary-hover` rather than changing shape or weight. Link-style actions use `button-link`, which is transparent, borderless, and copper-amber text-only for inline navigation.

Cards use a dark fill, subtle border, and 8px radius. They should feel like contained modules inside the larger workspace, with enough padding to support short headings and short descriptive text. Keep card content simple and avoid stacking too many secondary actions inside a single card.

Inputs should be understated and match the same dark surface family. Use a small radius, muted border, and calm text color so fields blend into the editor environment rather than competing for attention. Focus states should rely on clear copper-amber emphasis rather than large shadows.

Sidebar panels and explorer sections should remain dense but readable: thin separators, compact row height, and restrained chrome. Lists and navigational items should use copper-amber for active or actionable states, with neutral text for static explanatory copy. Icons are lightweight line icons and should inherit the same restrained color system as the text around them.

## Do's and Don'ts

- Do use the copper-amber primary color for the clearest interactive actions and links.
- Do keep surfaces dark and close in tone so hierarchy comes from contrast, not decoration.
- Do preserve compact button sizing and modest padding for a true developer-tool feel.
- Do rely on borders and subtle tonal changes to separate panels and cards.
- Don't introduce large shadows, glossy effects, or heavy gradients.
- Don't round corners aggressively; avoid pill-shaped controls unless a token explicitly calls for them.
- Don't use bright text colors or large typographic jumps for routine content.
- Don't center core workspace content unless it is a deliberate onboarding or empty-state treatment.