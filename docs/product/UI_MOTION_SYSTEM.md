# UI Motion System

This document defines the Smart Menu V1 motion boundary. Motion is allowed only when it clarifies interaction state, spatial relationship, or operation feedback.

## Principles

- Keep motion short, quiet, and tied to a user action or data update.
- Preserve critical restaurant facts at all times: table context, prices, allergens, dietary tags, sold-out state, cart contents, no-online-payment notice, order status, and staff/kitchen action state.
- Respect `prefers-reduced-motion`; reduced motion must keep the interface fully usable without relying on movement.
- Adapt public inspiration into local patterns. Do not copy third-party layouts, source code, assets, brand systems, or proprietary interaction sequences.
- Prefer CSS transitions and platform APIs over new production dependencies.

## Tokens

| Token | Value | Use |
| --- | ---: | --- |
| `motion-fast` | `120ms` | Button press, chip state, small affordance feedback. |
| `motion-standard` | `180ms` | Drawer/sheet, card emphasis, validation state. |
| `motion-slow` | `240ms` | Larger panel entry when it helps orientation. |
| `motion-max` | `300ms` | Absolute maximum without a separate review. |

Allowed easing:

- `ease` for existing lightweight transitions.
- `cubic-bezier(0.2, 0, 0, 1)` for emphasized entry.
- `cubic-bezier(0.4, 0, 0.2, 1)` for standard state changes.

Allowed animated properties:

- `opacity`
- `transform`
- `background-color`
- `border-color`
- `box-shadow`

Avoid animating layout properties such as `width`, `height`, `top`, `left`, `font-size`, `letter-spacing`, or large `filter`/blur effects.

## Surface Guidance

Guest menu:

- Category changes may highlight the active pill and update counts.
- Add-to-cart feedback may emphasize the tapped button or cart bar.
- Allergens, sold-out badges, prices, and no-payment copy must not animate out of visibility.

Cart and item detail:

- Drawers and sheets may enter with opacity plus a small vertical transform.
- Reduced motion should remove travel and keep instant state changes.

Order status:

- Status progression may emphasize the newest step.
- The textual status must remain the primary signal.

Staff and kitchen:

- New or changed orders may get a short attention state.
- Accept, reject, ready, served, and close-session actions need clear text and disabled/loading states; motion cannot replace confirmation.

Admin:

- Validation and save feedback may use border/background changes.
- Publication blockers must remain visible until resolved.

## Verification

Before finishing a motion change, run:

```sh
pnpm run ui:motion:check
pnpm run typecheck
```

For visual changes, capture browser screenshots for normal and reduced-motion modes. For order-related UI changes, also run pricing and order service tests.
