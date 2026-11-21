# Visible radio controls in tool options

**Branch:** `feature/visible-radios`
**Applies to:** every `RadioPill` / `SegmentedControl` option and the Compression level cards in `/tools/compress-pdf`
**Status:** implemented

## What changed

Radio options used to be styled pills or cards whose actual `<input type="radio">` was hidden with
`sr-only`. The selected state was communicated only by the surrounding colors and border. Now each pill
and each Compression level card renders a native radio circle next to its label:

- `src/components/ui.tsx` — `RadioPill` uses a 14 px (`h-3.5 w-3.5`) native radio with
  `accent-mint-600`, and its label is `inline-flex items-center gap-2` so the circle sits beside the
  option text.
- `src/components/tools/CompressTool.tsx` — the three level cards keep their border, background,
  description, and **Recommended** badge, but the radio moves out of `sr-only` and into the header row
  next to the option name. The whole card is still one `<label>`, so clicking anywhere on it selects
  the option.

No option values, tool logic, or state handling changed.

## Why native radios, visibly

**Accuracy.** A visible native radio makes the real state visible. The circle is driven by the input's
`checked` property, not a parallel CSS class, so what a user sees cannot drift from the value the tool
uses. The browser still enforces one selection per `name`, and the existing
`<fieldset disabled={busy}>` in Compression level now disables the visible controls as well as the
visual state during a run.

**Keyboard.** Native radios participate in normal focus order: `Tab` reaches the group, arrow keys move
between options, and `Space` selects one. The label's `has-[:focus-visible]:ring-2` ring shows where
focus is. No custom key handlers or `role` shims are needed.

**Screen readers.** With the input inside its `<label>` and the group named by the surrounding
`role="radiogroup"`, `aria-label`, or `<legend>`, assistive technology announces a real radio group
with the current selection ("Balanced, radio button, checked, 2 of 3"). Hiding the control previously
left sighted keyboard users and screen-reader users relying on styling to infer selection.

## Responsive notes

- `SegmentedControl` keeps `flex-wrap`, so buttons wrap instead of squeezing on narrow screens.
- The radio is `shrink-0`; the 8 px `gap-2` and existing `px-3.5` padding leave short labels (e.g. `mm`,
  `JPG`, `Fit`, `2`) legible at phone widths.
- The Compression cards stay in one column on phones and become `sm:grid-cols-3` on wider screens;
  the radio plus option name share the left side of the header row while **Recommended** stays on the
  right.
- No padding or gap overrides were needed in the tool components; the shared styles cover both breakpoints.

## Verification

```bash
npm test
npm run typecheck
npm run build
```

Manual checks:

1. Open any tool with segmented options (for example `/tools/rotate-pdf`) with a PDF loaded: each pill
   shows a radio, and arrow keys move the selection.
2. Open `/tools/compress-pdf` with a PDF loaded: each card shows a radio beside Light / Balanced /
   Strong, **Recommended** remains on the Balanced card, and clicking the description also selects it.
3. Repeat both checks at phone and desktop widths.
