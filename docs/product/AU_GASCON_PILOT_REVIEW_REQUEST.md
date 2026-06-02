# Au Gascon Pilot Review Request

This document is a copy-ready request for the restaurant owner/manager, kitchen lead, and accounting/TVA reviewer to complete the
10-row Softs pilot CSV:

```text
docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv
```

The separate `docs/product/AU_GASCON_PILOT_DECISION_INPUT.synthetic-test.csv` file is synthetic local-only test data for exercising the
importer path. It is not restaurant sign-off evidence.

It is not legal, accounting, or allergen advice. Do not use guessed allergen, dietary, TVA, or price decisions. If a reviewer is unsure,
mark the relevant status as `NEEDS_REVIEW`.

## Message To Send

Subject: Au Gascon - 10-item menu pilot review needed before online publication

Hello,

Before we can publish the first Au Gascon online menu pilot, we need the restaurant team to review 10 Softs items in the attached CSV.
This is a limited pilot to test the review workflow before processing the full menu.

Please complete only the decision columns. The current menu data columns are for reference and should not be edited directly.

Required reviewers:

- Owner/manager: confirm that customer-facing item names and pilot scope are acceptable.
- Kitchen lead: confirm allergens and dietary tags from recipes, preparation practices, and supplier labels.
- Accounting/TVA reviewer: confirm TVA and price treatment from the restaurant/accounting source.

For each row, please fill:

- `kitchen allergen status`
- `kitchen corrected allergens`
- `kitchen dietary status`
- `kitchen corrected dietary tags`
- `accounting TVA status`
- `accounting corrected TVA`
- `price decision`
- `reviewer name`
- `reviewer role`
- `source notes`

Allowed status values are:

- `CONFIRMED`
- `REJECTED`
- `NEEDS_REVIEW`

`REJECTED` and `NEEDS_REVIEW` are valid review outcomes for the dry-run report, but they are blockers for CSV `--apply`. A row can be
bulk-applied only after kitchen allergen, kitchen dietary, and accounting TVA statuses are all `CONFIRMED`.

Important rules:

- If the current allergen field says `TO CONFIRM`, do not leave `kitchen corrected allergens` blank when confirming. Write `none` only if
  the kitchen confirms there are no applicable structured allergens, or write the confirmed structured allergen codes.
- If the current dietary tag field says `TO CONFIRM`, do not leave `kitchen corrected dietary tags` blank when confirming. Write `none`
  only if the kitchen confirms no structured dietary tags apply, or write the confirmed structured dietary tag codes.
- If TVA, price, allergens, or dietary tags need changes, write the corrected value and mark the row for admin update first. The import
  tool will not apply review confirmation until the structured menu data is updated.
- `source notes` must say what was checked, for example supplier label, recipe sheet, bottle label, accounting review, or manager
  confirmation. Do not include secrets, payment credentials, customer data, or private staff data.

After the CSV is returned, the technical team will run a dry-run first. No database write should happen until the dry-run reports ready
rows, no structured conflicts, and all three review statuses are `CONFIRMED`.

## Message En Francais

Objet : Au Gascon - revue pilote de 10 articles avant publication du menu en ligne

Bonjour,

Avant la publication du premier pilote du menu en ligne Au Gascon, nous avons besoin d'une verification restaurant sur 10 articles de la
categorie Softs. Ce pilote sert a tester le processus de validation avant de traiter le menu complet.

Merci de remplir uniquement les colonnes de decision. Les colonnes de donnees actuelles du menu sont fournies pour reference et ne doivent
pas etre modifiees directement.

Validateurs requis :

- Gerant/responsable : confirmer que les libelles visibles par les clients et le perimetre du pilote sont acceptables.
- Responsable cuisine : confirmer les allergenes et tags alimentaires a partir des recettes, pratiques de preparation et etiquettes
  fournisseurs.
- Comptabilite/TVA : confirmer le traitement TVA et les prix a partir de la source restaurant/comptable.

Valeurs autorisees pour les statuts :

- `CONFIRMED`
- `REJECTED`
- `NEEDS_REVIEW`

`REJECTED` et `NEEDS_REVIEW` sont des resultats valides pour le rapport dry-run, mais ils bloquent le `--apply` CSV. Une ligne ne peut
etre appliquee en lot que lorsque les statuts allergenes cuisine, tags cuisine et TVA comptabilite sont tous `CONFIRMED`.

Regles importantes :

- Si le champ allergenes actuel indique `TO CONFIRM`, ne pas confirmer en laissant la correction vide. Ecrire `none` seulement si la
  cuisine confirme qu'aucun allergene structure ne s'applique, sinon ecrire les codes allergenes confirmes.
- Si le champ dietary tags actuel indique `TO CONFIRM`, ne pas confirmer en laissant la correction vide. Ecrire `none` seulement si aucun
  tag structure ne s'applique, sinon ecrire les codes confirmes.
- Si TVA, prix, allergenes ou tags doivent changer, indiquer la valeur corrigee et demander une mise a jour admin avant validation finale.
- La colonne `source notes` doit indiquer la source verifiee : etiquette fournisseur, fiche recette, etiquette bouteille, revue comptable
  ou confirmation gerant.

## Field Guide

| Field | Who fills it | What to write |
| --- | --- | --- |
| `owner translation decision` | Owner/manager | Optional pilot note such as `accepted`, `needs copy edit`, or a short correction note. |
| `kitchen allergen status` | Kitchen lead | `CONFIRMED`, `REJECTED`, or `NEEDS_REVIEW`. |
| `kitchen corrected allergens` | Kitchen lead | `none`, or semicolon-separated allergen codes. Required when confirming a `TO CONFIRM` allergen row. |
| `kitchen dietary status` | Kitchen lead | `CONFIRMED`, `REJECTED`, or `NEEDS_REVIEW`. |
| `kitchen corrected dietary tags` | Kitchen lead | `none`, or semicolon-separated dietary tag codes. Required when confirming a `TO CONFIRM` dietary row. |
| `accounting TVA status` | Accounting/TVA reviewer | `CONFIRMED`, `REJECTED`, or `NEEDS_REVIEW`. |
| `accounting corrected TVA` | Accounting/TVA reviewer | Current value such as `TVA 10%`, or the corrected TVA name if admin must update it first. |
| `price decision` | Accounting/TVA reviewer | `current accepted`, or the corrected price if admin must update it first. |
| `modeling decision` | Owner/manager | Optional for this Softs pilot unless the item should be split, merged, hidden, or modeled differently. |
| `reviewer name` | Reviewer/contact | Human reviewer name or accountable restaurant contact. |
| `reviewer role` | Reviewer/contact | Example: `owner`, `kitchen lead`, `accounting`, or `owner/accounting`. |
| `source notes` | Reviewer/contact | What source was checked. Required for every row that has statuses. |

## Structured Codes

Use these allergen codes when the kitchen confirms a structured allergen applies:

```text
gluten; crustaceans; eggs; fish; peanuts; soybeans; milk; nuts; celery; mustard; sesame; sulfites; lupin; molluscs
```

Use these dietary tag codes when the kitchen confirms a structured tag applies:

```text
pork; beef; chicken; seafood; vegetarian; vegan; gluten-free-friendly; halal-friendly; spicy; signature; alcohol
```

For no applicable structured allergens or dietary tags, write:

```text
none
```

Do not write free text such as `no problem`, `safe`, `normal`, or `ok` in corrected allergen/tag fields. Use `source notes` for
explanations.

## Pilot Rows

| SKU | Item | Current price | Current TVA | Current allergens | Current dietary tags |
| --- | --- | ---: | --- | --- | --- |
| `SOFTS-COCA-COLA-33CL` | Coca Cola 33cl | 3,60 | TVA 10% | TO CONFIRM | TO CONFIRM |
| `SOFTS-COCA-ZERO-33CL` | Coca Zero 33cl | 3,60 | TVA 10% | TO CONFIRM | TO CONFIRM |
| `SOFTS-EAU-MINERALE-VITTEL-100CL` | Eau minerale Vittel 100cl | 4,00 | TVA 10% | TO CONFIRM | TO CONFIRM |
| `SOFTS-EAU-MINERALE-VITTEL-50CL` | Eau minerale Vittel 50cl | 2,80 | TVA 10% | TO CONFIRM | TO CONFIRM |
| `SOFTS-FANTA-25CL` | Fanta 25cl | 3,60 | TVA 10% | TO CONFIRM | TO CONFIRM |
| `SOFTS-FUZETEA-SAVEUR-PECHE-25CL` | Fuzetea saveur peche 25cl | 3,60 | TVA 10% | TO CONFIRM | TO CONFIRM |
| `SOFTS-JUS-DE-FRUITS-25CL` | Jus de fruits 25cl | 3,50 | TVA 10% | TO CONFIRM | TO CONFIRM |
| `SOFTS-LIMONADE-SPRITE-CITRON-CITRON-VERT-25CL` | Limonade Sprite citron / citron vert 25cl | 3,60 | TVA 10% | TO CONFIRM | TO CONFIRM |
| `SOFTS-ORANGINA-33CL` | Orangina 33cl | 3,00 | TVA 10% | TO CONFIRM | TO CONFIRM |
| `SOFTS-SCHWEPPES-TONIC-33CL` | Schweppes Tonic 33cl | 3,20 | TVA 10% | TO CONFIRM | TO CONFIRM |

## Technical Dry-Run After Return

Run dry-run first:

```bash
DATABASE_URL="postgresql://..." pnpm run menu:decisions:au-gascon -- --file docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv
```

Apply only after dry-run reports ready rows, no structured conflict, and all three review statuses are `CONFIRMED`:

```bash
DATABASE_URL="postgresql://..." pnpm run menu:decisions:au-gascon -- --file docs/product/AU_GASCON_PILOT_DECISION_INPUT.csv --apply
```

Do not run `--apply` against production. Use a reviewed local or staging-like database first.
