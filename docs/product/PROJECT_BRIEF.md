# Smart Menu MVP Project Brief

- Project: smart-menu-mvp
- Idea: 法国餐厅移动端 Web 扫码点餐系统
- Profile: strict

## Problem

Restaurants need a lightweight mobile web ordering flow that starts from a table QR code and lets staff receive, confirm, and prepare orders without replacing the existing payment or POS setup.

## Users

- Guest: scans the table QR code, reads the menu, submits an order, and checks status.
- Waiter: accepts or rejects orders and marks served state.
- Kitchen: views accepted items and updates preparation state.
- Manager/owner/admin: maintains restaurants, tables, menu data, staff, prices, allergens, and sold-out state.

## Goals

- Support `fr`, `en`, and `zh` menu browsing.
- Submit orders from an active table session.
- Preserve order-time menu, price, and tax snapshots.
- Keep payment and POS outside v1.

## Non-goals

- Real online payment.
- Full cash register replacement.
- Deep POS integration.
- Complex AI, loyalty, delivery, B2B invoicing, or reporting.

## Success criteria

- A guest can scan, browse, add to cart, and submit.
- Staff can accept/reject and kitchen can update status.
- Admin can maintain menu and table data.
- Sold-out, table-session, price, tax, and allergen rules are enforced server-side.