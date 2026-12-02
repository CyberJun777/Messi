---
name: 궁금하궁
description: 경복궁 동선 안내 앱. 전각마다 옻칠 현판을 걸고, 안내는 사극 자막 띠로 흐른다.
colors:
  wall: "#e6e8e5"
  pane: "#f3f4f2"
  ink: "#1c1917"
  muted: "#59524a"
  line: "#cfc9bd"
  lacquer: "#15120f"
  frame: "#3a2e22"
  gold: "#c9a24b"
  hanji: "#f1ead7"
  band: "#2a2420"
  dan: "#8e2a1f"
  dan-dark: "#6f1f16"
  map-ground: "#dfddd6"
  error-bg: "#f6e3df"
  error-line: "#d9a79d"
typography:
  display:
    fontFamily: "JoseonPalace, Noto Serif KR, serif"
    fontSize: "3rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.06em"
  hanja:
    fontFamily: "JoseonPalace, Noto Serif KR, serif"
    fontSize: "clamp(3.5rem, 16vw, 5rem)"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "0.08em"
  headline:
    fontFamily: "JoseonPalace, Noto Serif KR, serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1
  title:
    fontFamily: "JoseonPalace, Noto Serif KR, serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.3
  subtitle:
    fontFamily: "JoseonPalace, Noto Serif KR, serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "JoseonPalace, Noto Serif KR, serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "JoseonPalace, Noto Serif KR, serif"
    fontSize: "0.9375rem"
    fontWeight: 400
  caption:
    fontFamily: "JoseonPalace, Noto Serif KR, serif"
    fontSize: "0.875rem"
    fontWeight: 400
  login-action:
    fontFamily: "JoseonGulim, JoseonPalace, Noto Serif KR, serif"
    fontSize: "1.0625rem"
    fontWeight: 400
rounded:
  none: "0px"
  btn: "12px"
  box: "14px"
  bubble: "18px"
  tabbar: "22px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.dan}"
    textColor: "#ffffff"
    rounded: "{rounded.btn}"
    padding: "10px 16px"
    height: "44px"
  button-primary-active:
    backgroundColor: "{colors.dan-dark}"
  button-next:
    backgroundColor: "{colors.dan}"
    textColor: "#ffffff"
    rounded: "{rounded.btn}"
    height: "52px"
    width: "100%"
  button-secondary:
    backgroundColor: "{colors.pane}"
    textColor: "{colors.ink}"
    rounded: "{rounded.btn}"
    padding: "10px 16px"
    height: "44px"
  button-toggle-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.pane}"
  chip:
    backgroundColor: "{colors.pane}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "6px 12px"
    height: "44px"
  input:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.btn}"
    padding: "10px 12px"
    height: "48px"
  plaque:
    backgroundColor: "{colors.lacquer}"
    textColor: "{colors.gold}"
    rounded: "{rounded.none}"
    padding: "18px 12px 14px"
  subtitle-band:
    backgroundColor: "{colors.band}"
    textColor: "{colors.hanji}"
    typography: "{typography.subtitle}"
    rounded: "{rounded.none}"
    padding: "14px 16px"
  header-bar:
    backgroundColor: "{colors.wall}"
    textColor: "{colors.ink}"
    typography: "{typography.headline}"
    height: "44px"
    padding: "0 16px"
  tab-bar:
    backgroundColor: "{colors.pane}"
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    height: "56px"
  message-user:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.pane}"
    rounded: "{rounded.bubble}"
    padding: "10px 14px"
  message-bot:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.bubble}"
    padding: "10px 14px"
---

# Design System: 궁금하궁

## Overview

**Creative North Star: "The Hanging Plaque"** (현판과 사극 자막)

The app is a palace courtyard at midday. A cool plaster wall is the ground; on it hangs one black-lacquer plaque, framed in dark wood with a hairline of gold, naming the hall you stand in. Everything else is either a ledger line on the wall or a dark subtitle band, the way a historical drama captions its scenes. There is one framed object per screen, and it is always the plaque.

Density is low and the layout is a single 640px column built for one thumb, outdoors. Lists are ruled ledgers, not card stacks. Status reads by shape (bare numeral, filled ink square, numeral inside the plaque), never by color alone. The identity speaks in one brush calligraphy face, 조선궁서체, at a single normal weight; informational text after entry uses Pretendard (see The Brush-Is-Identity Rule).

Four 3D clay-style characters (왕, 궁녀, 신하, 강아지; `images/*.webp`) are brand assets, not decoration: they run as a procession across the splash, the king stands on the login screen, and the 신하 heads the 해설사 chat as the guide. Rejected by the user: decorative pattern backgrounds, blob or arch logos, the cream-plus-red palette, rounded thick cards and buttons.

**Key Characteristics:**
- One lacquer plaque per screen, hung with a swing-down motion; nothing else gets a frame.
- Subtitle bands (먹색 on 한지빛) carry instructions, confirmations, toasts, and key notices.
- Ruled ledgers (1px lines) instead of cards.
- Square identity, modern chrome: the plaque and subtitle bands keep right angles; buttons, boxes, the map, chat bubbles and the floating tab bar are rounded and softly lifted (see The Square-Core, Soft-Chrome Rule).
- One brush face for everything; hierarchy comes from size, not weight.
- Vermilion means "press this" or "go here".

## Colors

A cool plaster ground with lacquer black, gold leaf, hanji paper, and a single pillar vermilion.

### Primary
- **Pillar Vermilion** (dan): primary buttons, the 다음 행차 action, links, the active tab's top bar, map route arrows, the my-location pin, form accent and caret. Also the pillar pair under the plaque, its one architectural use.
- **Deep Vermilion** (dan-dark): pressed state of primary buttons; error text and error borders.

### Secondary
- **Gold Leaf** (gold): plaque lettering, the plaque's inner hairline, the item to find inside a subtitle band, the progress bar fill, the current map pin's border, focus outlines, text selection.

### Neutral
- **Courtyard Plaster** (wall): page ground, sticky progress strip, splash.
- **Pale Plaster** (pane): secondary buttons, chips, bot messages, tab bar, map pins at rest.
- **Ink** (ink): body text, 2px header and tab-bar rules, secondary-button borders, map frame, user messages, seen-stop number squares, pressed toggles.
- **Weathered Ink** (muted): secondary text, inactive tabs, placeholders.
- **Ledger Line** (line): 1px dividers between rows, sections, and the progress track.
- **Lacquer** (lacquer): plaque face.
- **Wood Frame** (frame): plaque's 6px outer border.
- **Smoke Band** (band): subtitle bands, toast, login message, chat context strip, key info section, splash speech bands.
- **Hanji** (hanji): text on bands and the Korean hall name on the plaque.
- **Map Ground** (map-ground), **Error Wash** (error-bg), **Error Line** (error-line): map backdrop and the chat error message only.

### Named Rules
**The Pillar-Red Rule.** Vermilion marks what you press or where you go next. Its only non-interactive use is the pillar pair under the plaque. Progress is gold, never vermilion.

**The Gold-Is-Lettering Rule.** Gold appears as letters, hairlines, and thin fills on dark grounds (plaque, band) or as the progress line. It is never a surface.

## Typography

**Display / Body Font:** JoseonPalace, 조선궁서체 (ChosunGs.woff, jsDelivr noonfonts), with Noto Serif KR 900 as fallback
**Login Actions Font:** JoseonGulim, 조선굴림체 (ChosunGu.woff), on the login button group only
**Hanja Fallback:** Noto Serif KR 900, loaded only to cover hanja the brush face lacks

**Character:** A single brush calligraphy face speaks every line, like a court scribe. The gulim face on the login buttons is the one plain, legible voice, reserved for account choices.

### Hierarchy
- **Display** (400, 3rem splash / 2.75rem login, line-height 1, 0.06em): the service name on the splash and login plaques.
- **Hanja** (900, clamp(3.5rem, 16vw, 5rem), 1.1, 0.08em): the hall name in hanja on the open plaque.
- **Headline** (400, 1.5rem, 1): header title, route progress heading, chat and info screen titles.
- **Title** (400, 1.25rem, 1.3): stop names in the ledger, info section heads. The Korean hall name on the plaque runs at 1.125rem.
- **Subtitle** (400, 1.1875rem, 1.5): the 찾아보시옵소서 band, centered and balanced.
- **Body** (400, 1.0625rem, 1.65): one step above default because the brush strokes are thin.
- **Label** (400, 0.9375rem): tabs, chips, band text, progress counts.
- **Caption** (400, 0.875rem): stop hints, map messages, header link, tertiary text links.

### Named Rules
**The Brush-Is-Identity Rule.** 조선궁서체 (single normal weight, `font-synthesis: none`) carries the identity: plaques, headings, the subtitle band, splash and login. After entry, informational text (body, buttons, tabs, chat) uses Pretendard for legibility outdoors. The gulim face is confined to the login action group.

**The Keep-All Rule.** Korean text uses `word-break: keep-all` with `overflow-wrap: anywhere`, and headings and bands use `text-wrap: balance`, so words never split mid-syllable-group.

## Layout

A single centered column, max 640px, with 16px side gutters (20px on login). The body is a full-height flex column: a 44px header bar with a 2px ink rule, a scrolling main area (12px 16px 24px padding), and a 56px three-tab bar with a 2px ink top rule. Login hides header and tabs.

The route screen opens with a sticky progress strip (plaster ground, 1px ledger line below, 4px track). Stops follow as a ruled ledger: 56px rows, a 32px number cell, 14px gap. The open stop replaces its row with the plaque, pillars, subtitle band, a short paragraph, a collapsible map (150–200px, expanding to 240–460px), and a two-column action grid whose full-width 52px 다음 행차 button sits lowest, within thumb reach. The toast floats 72px above the bottom, clear of the tab bar.

Spacing steps are 6, 8, 12, 16, and 24px, with 10 and 14px used inside bands and messages.

## Elevation & Depth

Two layers. The identity layer (plaque, subtitle bands, ledger rows) is flat and reads by tone; only the plaque hangs. The chrome layer (buttons, story box, map, legend, toast, done panel, chat bubbles, tab bar, header) floats on soft, low-contrast shadows like a current mobile app.

### Shadow Vocabulary
- **Lift** (`--lift: 0 1px 2px rgba(21,18,15,.06), 0 8px 24px -12px rgba(21,18,15,.28)`): story box, map, legend, map buttons, bot bubbles, key info section.
- **Lift high** (`--lift-hi`): the floating tab bar, toast, done panel.
- **Primary glow** (`0 6px 16px -8px rgba(142,42,31,.65)`): a vermilion under-glow on primary buttons.
- **Glass** (`backdrop-filter: saturate(1.4) blur(14px)` over 78% wall): the header and the tab bar.
- **Plaque hang** (`box-shadow: inset 0 0 0 3px #15120f, inset 0 0 0 4px #c9a24b, 0 10px 18px -12px rgba(21, 18, 15, .6)`): the inset rings draw the gold hairline inside the wood frame; the soft drop says it hangs off the wall.
- **Location pin** (`box-shadow: 0 2px 6px rgba(0, 0, 0, .35)`): lifts the my-location marker off the map tiles.

### Named Rules
**The One Hung Object Rule.** Within the identity layer only the plaque casts a shadow; bands and ledger rows sit flat. Chrome lifts are soft and never compete with the plaque's hang.

## Shapes

### Named Rules
**The Square-Core, Soft-Chrome Rule.** The plaque, its pillars, the subtitle bands, the login plaque and the reward scroll keep right angles: they are the palace. Everything around them is modern chrome: buttons and inputs 12px, boxes and the map 14px, the sticky 다음 button 16px, chat bubbles 18px with a 6px tail corner on the speaker's side, the tab bar 22px, and chips and the progress track as pills. Map pins stay square; the my-location teardrop points at the real position.

## Components

### Buttons
Rounded (12px), confident, pressed with a slight 0.98 scale.
- **Shape:** 12px radius, 44px minimum height, 10px 16px padding.
- **Primary:** vermilion with white text and a soft vermilion under-glow. The 다음 행차 variant spans the row and sticks above the tab bar at 16px radius.
- **Active:** darkens to deep vermilion.
- **Secondary:** white with a 1px ledger-line border and ink text.
- **Toggle on** (aria-pressed): fills with ink, text in pale plaster.
- **Text link button:** no fill, muted underlined caption text, 12px vertical padding for the target.
- **Focus:** 3px outline, 2px offset: vermilion on light grounds (gold fades on plaster), gold inside dark bands, the plaque, the done panel and the toast.
- **Disabled:** 50% opacity.
- **Social login:** white with a #c4c0b8 border; Kakao in its own brand yellow. These are third-party brand colors, not system tokens.

### Chips
- **Style:** pale plaster, 1px ledger-line border, ink label text, 40px minimum height, 6px 12px padding. Used for suggested questions above the chat field.

### Inputs / Fields
- **Style:** white field, 1px ink border, 2px radius, 48px minimum height, 10px 12px padding, 1rem text, muted placeholder.
- **Focus:** the global 3px vermilion outline; caret in vermilion.

### Navigation
- **Header bar:** 44px glass (blurred translucent plaster), the service name in headline brush type, a 1px ledger hairline below.
- **Tab bar:** a floating glass pill (22px radius, 12px side inset, 10px above the safe area, lift-high shadow) holding three equal 52px tabs. Inactive tabs in weathered ink; the current tab is vermilion text on a 10% vermilion pill.

### Plaque (signature)
The lacquer board that names the current hall. Lacquer face, 6px wood-frame border, an inset gold hairline, gold hanja at the hanja size, the Korean name and number below in hanji and gold. A pair of 12px vermilion pillars, 18px tall and inset 12% from each side, stands beneath it. On entry it swings down from its top edge (`hang`: translateY(-120%) rotate(-8deg) to rotate(3deg) to rest, 0.6s on the route, 0.9s on the splash, `cubic-bezier(.2, 1.4, .4, 1)`). The splash and login reuse it for the service name.

### Subtitle Band (signature)
A smoke-band strip with hanji text, centered and balanced, with the thing to find in gold. The same band carries the toast (gold underlined undo action), the login message, the chat context strip, the route-complete notice, and the key visitor-info section.

### Ruled Ledger
Remaining stops as 1px-ruled rows, no boxes. The number cell shows state by shape: a bare ink numeral (ahead), a filled ink square with a pale numeral (seen, with the name dimmed to muted), or the gold numeral inside the open plaque (current). Map pins repeat the grammar: dashed ink square, solid ink square, gold-bordered lacquer square.

### Chat Messages
Rounded bubbles (18px, the speaker's lower corner at 6px), max 86% wide. The user's message is solid ink on the right; the guide's is white with a soft lift on the left. Errors use the error wash, deep vermilion text, and an outlined retry button. The 신하 character (66px) stands at the head of the chat beside the title.

### Character Procession (signature)
The four character images run left to right across the splash, bobbing, with dust puffs and smoke-band speech tags, then flip and run back above the plaque. Removed entirely under reduced motion.

## Do's and Don'ts

### Do:
- **Do** hang exactly one plaque per screen for the place or name that matters, and let it swing down when it changes.
- **Do** put instructions and confirmations in a smoke subtitle band with hanji text and the key word in gold.
- **Do** divide lists with 1px ledger lines and show state by shape (bare numeral, filled ink square, plaque).
- **Do** keep vermilion for buttons, links, the active tab, route arrows, and the location pin; use gold for progress.
- **Do** set identity text (plaques, headings, the subtitle band, splash and login) in 조선궁서체 at weight 400, and informational text after entry in Pretendard; keep 조선굴림체 to the login actions.
- **Do** use the four characters as the cast: procession on the splash, king on login, 신하 as the chat guide.
- **Do** keep tap targets at 44px or more (40px for compact map and chip controls) and the main action near the bottom.
- **Do** honor reduced motion by stopping all animation and hiding the procession.

### Don't:
- **Don't** round the plaque, pillars, subtitle bands or reward scroll; rounding belongs to the chrome around them.
- **Don't** return to a cream ground with red; the ground is cool plaster.
- **Don't** add decorative pattern backgrounds, blob shapes, or arch logos.
- **Don't** stack the map and a card list at equal weight; the plaque leads and the map folds beneath it.
- **Don't** give any surface but the plaque a wood frame or a hard drop shadow; chrome lifts stay soft and low-contrast.
- **Don't** use vermilion for progress, status, or decoration beyond the plaque's pillars.
- **Don't** rely on bold for emphasis; the brush face has one weight and synthesis is off.
