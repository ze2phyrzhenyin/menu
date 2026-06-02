import type { Prisma } from "@prisma/client";

export interface AdminMenuModifierInput {
  name: string;
  type: string;
  isRequired: boolean;
  minChoices: number;
  maxChoices: number;
  options: Array<{
    name: string;
    priceDeltaCents: number;
    isActive: boolean;
    sortOrder: number;
  }>;
}

export async function createMenuItemModifiers(
  tx: Prisma.TransactionClient,
  input: {
    restaurantId: string;
    menuItemId: string;
    modifiers: AdminMenuModifierInput[];
  }
) {
  for (const modifier of input.modifiers) {
    await tx.modifier.create({
      data: {
        restaurantId: input.restaurantId,
        name: modifier.name,
        type: modifier.type,
        isRequired: modifier.isRequired,
        minChoices: modifier.minChoices,
        maxChoices: modifier.maxChoices,
        options: {
          create: modifier.options.map((option, optionIndex) => ({
            name: option.name,
            priceDeltaCents: option.priceDeltaCents,
            isActive: option.isActive,
            sortOrder: option.sortOrder ?? optionIndex
          }))
        },
        menuItems: {
          create: {
            menuItemId: input.menuItemId
          }
        }
      }
    });
  }
}

export async function replaceMenuItemModifiers(
  tx: Prisma.TransactionClient,
  input: {
    restaurantId: string;
    menuItemId: string;
    modifiers: AdminMenuModifierInput[];
  }
) {
  const currentLinks = await tx.menuItemModifier.findMany({
    where: { menuItemId: input.menuItemId },
    select: { modifierId: true }
  });
  const modifierIds = currentLinks.map((link) => link.modifierId);
  await tx.menuItemModifier.deleteMany({ where: { menuItemId: input.menuItemId } });
  if (modifierIds.length > 0) {
    await tx.modifier.deleteMany({
      where: {
        restaurantId: input.restaurantId,
        id: { in: modifierIds }
      }
    });
  }
  await createMenuItemModifiers(tx, input);
}
