# Architecture

## Context

`smart-menu-mvp` is a mobile web QR ordering MVP for restaurants in France.

## Components

- Next.js App Router pages for guest, staff, kitchen, and admin surfaces.
- API routes with uniform success/error responses.
- Prisma data model with restaurant-scoped multi-tenant IDs.
- Service layer for menu, order, table session, pricing, tax, kitchen, and QR rules.
- Repository layer for database access.

## Data flow

1. Guest scans a QR code containing restaurant slug and table code.
2. Backend opens or validates a table session.
3. Guest loads menu data by locale.
4. Guest submits cart.
5. Backend revalidates session, sold-out state, prices, taxes, and modifiers.
6. Staff accepts or rejects.
7. Kitchen updates preparation status.
8. Guest status page reflects order state.

## External systems

None are required in v1. Payment, POS, receipts, and AI are reserved only.

## Security considerations

- No real secrets in the repository.
- Role checks must be centralized.
- Table session validation must happen server-side.
- Guest order APIs must not trust client price or tax data.

## Testing strategy

- Unit tests for pricing, tax, table session, and order service rules.
- API tests for public order submission and staff status transitions.
- UI smoke tests for guest, staff, kitchen, and admin entry pages.