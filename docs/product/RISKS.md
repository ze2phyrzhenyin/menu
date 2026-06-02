# Risks

## Technical risks

- Client-side cart data may become stale.
- Table sessions may remain open too long.
- Order status transitions may diverge between waiter and kitchen views.

## Product risks

- Staff workflow may not match real restaurant operations.
- Multilingual menu maintenance may be more expensive than expected.

## Security risks

- Guest APIs may expose cross-restaurant data if restaurant scoping is missed.
- Staff/admin APIs require role checks before production use.

## Operational risks

- The MVP does not replace payment or POS operations.
- Restaurants need a fallback when devices or network fail.

## Mitigations

- Centralize business rules in services.
- Add tests for stale price, sold-out, and closed-session cases.
- Keep payment, POS, and AI inactive until separate reviews.