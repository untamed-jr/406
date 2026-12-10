# Design system

The look of the Burbank Lodge No. 406 site and dashboard. The values live in [`src/styles/tokens.css`](src/styles/tokens.css). Pages use the token names, never raw colours, and [`tests/unit/contrast.test.ts`](tests/unit/contrast.test.ts) checks every surface against WCAG 2.1 AA.

## Where it comes from

The system is derived from four Scrolltide templates, keeping what suits a lodge and leaving out what fails accessibility or reads as a luxury brand.

| Template       | What we kept                                                                      |
| -------------- | --------------------------------------------------------------------------------- |
| Rann Mahal     | Warm night-stone darks, gold hairlines, Cormorant Garamond with Jost, side scrims |
| The Long Light | Parchment reading surface, lodge-blue cloth, roman-plus-italic titles             |
| Carrara        | The dark stage for the showpiece orbit, gold as the single accent                 |
| Plinth         | The diamond ornament and the structure of the Past Masters wall                   |

What we left out:

- Text smaller than 13px, light (300) body text, and text at low opacity over moving images.
- Scroll hijacking (smooth-scroll libraries, wheel capture) and motion that ignores reduced-motion settings.
- Fonts loaded from Google's servers. Every font is self-hosted.

## Colour

Four families. The interface stays quiet so the Temple film, the scanned lodge room and the starry ceiling carry the colour.

| Family      | Token            | Value     | Role                                         |
| ----------- | ---------------- | --------- | -------------------------------------------- |
| Night stone | `night-stone`    | `#110C07` | Dark page, Temple film and orbit background  |
|             | `coal`           | `#1C150E` | Raised surfaces on dark                      |
|             | `ember`          | `#3B3024` | Rules on dark                                |
|             | `cream`          | `#F4EDE0` | Text on dark                                 |
|             | `cream-muted`    | `#BFB4A2` | Secondary text on dark                       |
| Lodge blue  | `midnight`       | `#0C1330` | Starry ceiling, 3D tour, history books       |
|             | `lodge-blue`     | `#1F2A4D` | Links and buttons on light; book cloth       |
|             | `blue-haze`      | `#3A4A7A` | Rules and control borders on midnight        |
| Gold leaf   | `gold`           | `#C9A25B` | The accent on dark: buttons, hairlines, foil |
|             | `gold-light`     | `#E7C98D` | Focus ring and hover on dark                 |
|             | `gold-deep`      | `#8A6E3C` | Ornament only                                |
|             | `gold-ink`       | `#1A1004` | Text on gold buttons                         |
| Parchment   | `parchment`      | `#F3EDE2` | Light reading pages and the dashboard        |
|             | `vellum`         | `#FBF8F2` | Cards on light                               |
|             | `parchment-rule` | `#D6CBB8` | Rules on light                               |
|             | `ink-brown`      | `#2B2620` | Text on light                                |
|             | `stone-grey`     | `#5F5547` | Secondary text and input borders on light    |
|             | `vellum-ink`     | `#F7F2E8` | Text on lodge-blue buttons                   |

Gold is never used for text on light pages (2:1). On light pages it is ornament only.

Two colours light the 3D scenes and are never used for text or interface: candle `#FFD9A0` and moonlight `#C9D6FF` (`--light-candle`, `--light-moon`).

### Surfaces

Each section picks one surface. The semantic tokens change with it, so components work on all three unchanged.

| Token                  | Day (default)  | `.theme-night` | `.theme-midnight` |
| ---------------------- | -------------- | -------------- | ----------------- |
| `--color-paper`        | parchment      | night-stone    | midnight          |
| `--color-paper-raised` | vellum         | coal           | lodge-blue        |
| `--color-ink`          | ink-brown      | cream          | cream             |
| `--color-ink-muted`    | stone-grey     | cream-muted    | cream-muted       |
| `--color-rule`         | parchment-rule | ember          | blue-haze         |
| `--color-accent`       | lodge-blue     | gold           | gold              |
| `--color-accent-ink`   | vellum-ink     | gold-ink       | gold-ink          |
| `--color-focus`        | lodge-blue     | gold-light     | gold-light        |

- **Day:** about, events, join, legal pages, the dashboard.
- **Night:** home hero and Temple film, the orbit, the footer.
- **Midnight:** the starry ceiling, the 3D tour controls, the history books.

The dark surfaces match the first and last frames of the 3D scenes, so a canvas blends into the page with no visible edge.

## Typography

| Token            | Family                  | Use                          |
| ---------------- | ----------------------- | ---------------------------- |
| `--font-display` | Cormorant Garamond, 500 | Headings, the wordmark       |
| `--font-body`    | Jost, 400 and 500       | Body text, labels, interface |

Both are SIL Open Font License 1.1 with no Reserved Font Name, self-hosted from `@fontsource-variable`. Their licences are served at `/licenses/`.

| Utility      | Size                                         | Line height | Use                                     |
| ------------ | -------------------------------------------- | ----------- | --------------------------------------- |
| `text-h1`    | `clamp(3.25rem, 7.4vw, 6.5rem)`              | 0.95        | One per page                            |
| `text-h2`    | `clamp(2.25rem, 4vw, 3.5rem)`                | 1           | Section titles                          |
| `text-h3`    | 1.75rem                                      | 1.1         | Card and event titles                   |
| `text-lede`  | 1.25rem                                      | 1.55        | Intro paragraphs                        |
| `text-base`  | 1.0625rem (17px)                             | 1.65        | Body text, at most 65 characters a line |
| `text-sm`    | 0.9375rem (15px)                             | 1.55        | Hints and metadata                      |
| `text-label` | 0.8125rem (13px), uppercase, 0.14em tracking | 1.3         | Eyebrows and labels; the smallest size  |

`text-xs` is removed, so nothing can be set below 13px.

**Signature:** titles pair a roman word with an italic one ("Burbank _Lodge_"). Section eyebrows can carry a Roman numeral ("II · Who we are").

## Spacing and layout

- Tailwind's 4px spacing scale for everything inside components.
- `--gutter`: `clamp(1.25rem, 4.5vw, 4.25rem)` page margin.
- `--section-space`: `clamp(3.5rem, 8vw, 7rem)` between sections.
- Text columns at most 65 characters (`max-w-prose`).

## Shape and depth

- `--radius-sm` 2px: cards, panels, swatches. `--radius-md` 4px: inputs.
- Buttons are pills (`rounded-full`).
- 1px hairline rules instead of shadows. Dark sections may carry a faint static grain. Content never sits on glass blur.

## Motion

- `--ease-soft`: `cubic-bezier(0.22, 0.61, 0.36, 1)`.
- `--duration-fast` 160ms (hover, focus), `--duration-base` 450ms (reveals), `--duration-slow` 1100ms (scene transitions).
- Reveals fade in and rise 14px. No blur.
- With reduced motion on, every duration is zero and scroll-driven scenes show their final frame.
- The page always scrolls natively. 3D scenes take the wheel and keyboard only while the visitor is inside the tour.

## Components

- **Buttons:** primary is filled `accent` with `accent-ink`; secondary is a 1px `ink` outline; quiet is an underlined `accent` link. All are at least 44px tall with a visible focus ring.
- **Links:** `accent`, underlined with 1px offset 0.3em.
- **Focus:** a 2px `focus` outline, offset 3px, on every interactive element.
- **Inputs:** 48px tall, `paper-raised` fill, `ink-muted` border, label above, hint below in `text-sm`.
- **Ornaments:** gold hairline rules, and a diamond (a square turned 45°) at their centre.
- **Wordmark:** "Lodge 406" in Cormorant, uppercase, tracked 0.32em, between two gold rules that fade out.

## Imagery and 3D

- Real lodge photos and scans show the real lodge. Generated media is limited to the Temple sequence and King Solomon, and never fills in the real room.
- Text over images or 3D sits on a scrim from the side it is on, so it stays readable over any frame.
- Every image has alt text. Decorative ornaments are hidden from screen readers.
- The 3D tour downloads only when a visitor asks for it.

## Accessibility rules

- WCAG 2.1 AA contrast on every surface, checked in CI.
- Nothing below 13px; body text 17px.
- Every interactive element is reachable and usable by keyboard, with a visible focus ring.
- Respect `prefers-reduced-motion`.
