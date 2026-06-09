# UI Motion Research Brief

Use this brief before implementing frontend motion. Search results must be recorded in a research ledger and checked with `pnpm run ui:motion:research:check`.

## Source Policy

Preferred source types: official-doc, public-product, open-source, case-study, article.
Preferred domains: developer.apple.com, m2.material.io, m3.material.io, web.dev, developer.mozilla.org, developer.chrome.com.

Avoid:
- copying proprietary source code
- copying brand-specific visual identity
- hiding prices, allergens, sold-out state, or table context
- adding payment, POS, receipt, invoice, deployment, or AI behavior
- motion that ignores prefers-reduced-motion

## Queries

### guest-menu-mobile

Surface: guest-menu
Search query: mobile restaurant menu category navigation cart drawer microinteractions reduced motion
Target components: src/components/menu/PublicMenuExperience.tsx, src/components/menu/CategoryNav.tsx, src/components/menu/MenuItemCard.tsx, src/components/cart/CartDrawer.tsx

Patterns to look for:
- category tab state change
- item add feedback
- cart drawer entry and exit
- visible sold-out and allergen states

### order-status

Surface: order-status
Search query: mobile order status timeline animation status transition accessibility reduced motion
Target components: src/components/orders/OrderStatusExperience.tsx, src/components/orders/OrderStatusTimeline.tsx, src/components/orders/OrderItemStatusList.tsx

Patterns to look for:
- status progression
- timeline emphasis
- non-motion fallback for status changes

### ops-boards

Surface: staff-kitchen
Search query: operations dashboard new item highlight queue card status change animation reduced motion
Target components: src/components/staff/StaffOrdersBoard.tsx, src/components/kitchen/KitchenBoard.tsx

Patterns to look for:
- new order attention state
- queue card update
- irreversible action feedback

### admin-crud

Surface: admin
Search query: admin CRUD form save feedback validation panel motion accessibility reduced motion
Target components: src/components/admin/AdminDashboard.tsx, src/components/admin/AdminMenuItemEditor.tsx, src/components/admin/MenuPublishGatePanel.tsx

Patterns to look for:
- form validation state
- save feedback
- publish blocker emphasis

### motion-accessibility

Surface: global
Search query: web animation accessibility prefers-reduced-motion interaction design guidelines
Target components: src/app/globals.css, docs/product/UI_MOTION_SYSTEM.md

Patterns to look for:
- reduced motion fallback
- duration and easing guidance
- motion as feedback rather than decoration
