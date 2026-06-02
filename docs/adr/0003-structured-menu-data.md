# ADR 0003: Structured Menu Data

## Status

Proposed

## Context

The menu must support multilingual content, prices, taxes, allergens, sold-out state, modifiers, and recommendations.

## Decision

Store menu entities, translations, allergens, tags, tax rates, and modifiers as structured data. Do not rely on generated free-form menu text for source-of-truth pricing or allergens.

## Consequences

Admin CRUD requires more fields, but order validation and guest safety are stronger.