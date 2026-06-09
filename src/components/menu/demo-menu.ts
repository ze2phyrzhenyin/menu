import type { PublicAllergenDTO, PublicDietaryTagDTO, PublicMenuDTO, PublicMenuItemDTO, PublicMenuModifierDTO, TableSessionDTO } from "@/types/public-menu";

const currency = "EUR";
const taxRate = "0.1000";

function allergen(code: string, name: string): PublicAllergenDTO {
  return { code, name, isEuMajor: true };
}

function tag(code: string, name: string, kind = "DIETARY"): PublicDietaryTagDTO {
  return { code, name, kind };
}

function modifier(id: string, name: string, options: Array<{ id: string; name: string; priceDeltaCents?: number }>): PublicMenuModifierDTO {
  return {
    id,
    name,
    type: "single",
    isRequired: true,
    minChoices: 1,
    maxChoices: 1,
    options: options.map((option, sortOrder) => ({
      id: option.id,
      name: option.name,
      priceDeltaCents: option.priceDeltaCents ?? 0,
      isActive: true,
      sortOrder
    }))
  };
}

function item(input: {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  priceCents: number;
  highlights?: string;
  recommendationReason?: string;
  isSoldOut?: boolean;
  isRecommended?: boolean;
  isSignature?: boolean;
  isNew?: boolean;
  isAlcohol?: boolean;
  spiceLevel?: number;
  suitableForKids?: boolean;
  suitableForSharing?: boolean;
  allergens?: PublicAllergenDTO[];
  dietaryTags?: PublicDietaryTagDTO[];
  modifiers?: PublicMenuModifierDTO[];
}): PublicMenuItemDTO {
  return {
    id: input.id,
    categoryId: input.categoryId,
    name: input.name,
    description: input.description,
    highlights: input.highlights ?? null,
    recommendationReason: input.recommendationReason ?? null,
    imageUrl: null,
    imageAlt: null,
    priceCents: input.priceCents,
    currency,
    taxRate,
    isSoldOut: input.isSoldOut ?? false,
    isRecommended: input.isRecommended ?? false,
    isSignature: input.isSignature ?? false,
    isNew: input.isNew ?? false,
    isAlcohol: input.isAlcohol ?? false,
    spiceLevel: input.spiceLevel ?? 0,
    suitableForKids: input.suitableForKids ?? false,
    suitableForSharing: input.suitableForSharing ?? false,
    recommendedServings: input.suitableForSharing ? 2 : null,
    estimatedPrepMinutes: null,
    allergens: input.allergens ?? [],
    dietaryTags: input.dietaryTags ?? [],
    modifiers: input.modifiers ?? []
  };
}

export function buildAuGasconDemoTableSession(tableCode: string): TableSessionDTO {
  return {
    id: `demo-session-${tableCode}`,
    tableId: `demo-table-${tableCode}`,
    tableCode,
    tableLabel: `Table ${tableCode.replace(/^T/, "")}`,
    sessionToken: `demo-session-token-${tableCode}`,
    status: "OPEN",
    expiresAt: null
  };
}

export function buildAuGasconDemoMenu(locale: string): PublicMenuDTO {
  const categories = [
    {
      id: "entrees",
      name: locale === "zh" ? "前菜" : locale === "en" ? "Starters" : "Entrees",
      description:
        locale === "zh"
          ? "以西南法经典风味开启这一桌。"
          : locale === "en"
            ? "Southwest classics to open the table."
            : "Pour ouvrir la table avec les classiques du Sud-Ouest.",
      sortOrder: 1,
      items: [
        item({
          id: "demo-foie-gras",
          categoryId: "entrees",
          name: "Foie gras mi-cuit maison",
          description: "Pain grille, chutney de saison et fleur de sel.",
          priceCents: 1850,
          highlights: "Maison",
          isRecommended: true,
          isSignature: true,
          recommendationReason: "Une entree riche et traditionnelle, parfaite pour partager au debut du repas.",
          allergens: [allergen("gluten", "Gluten")],
          dietaryTags: [tag("signature", "Signature")]
        }),
        item({
          id: "demo-salade-gasconne",
          categoryId: "entrees",
          name: "Salade gasconne",
          description: "Magret fume, gesiers confits, noix et jeunes pousses.",
          priceCents: 1450,
          suitableForSharing: true,
          allergens: [allergen("nuts", "Fruits a coque")]
        }),
        item({
          id: "demo-veloute",
          categoryId: "entrees",
          name: "Veloute du moment",
          description: "Legumes de saison, creme legere et herbes fraiches.",
          priceCents: 980,
          isNew: true,
          allergens: [allergen("milk", "Lait")],
          dietaryTags: [tag("vegetarian", "Vegetarien")]
        })
      ]
    },
    {
      id: "plats",
      name: locale === "zh" ? "主菜" : locale === "en" ? "Gascon Mains" : "Plats gascons",
      description:
        locale === "zh"
          ? "自制传统菜、鸭肉、豆焖锅与当季配菜。"
          : locale === "en"
            ? "House cooking, duck, cassoulet, and seasonal garnishes."
            : "Recettes maison, canard, cassoulet et garnitures de saison.",
      sortOrder: 2,
      items: [
        item({
          id: "demo-confit-canard",
          categoryId: "plats",
          name: "Confit de canard",
          description: "Pommes de terre sarladaises, jus court et salade verte.",
          priceCents: 2480,
          isRecommended: true,
          isSignature: true,
          recommendationReason: "Le classique du Sud-Ouest: genereux, croustillant et lisible pour les clients internationaux."
        }),
        item({
          id: "demo-cassoulet",
          categoryId: "plats",
          name: "Cassoulet toulousain",
          description: "Haricots lingots, saucisse, confit et chapelure doree.",
          priceCents: 2650,
          highlights: "Plat signature",
          isSignature: true,
          allergens: [allergen("gluten", "Gluten")]
        }),
        item({
          id: "demo-poisson",
          categoryId: "plats",
          name: "Poisson du marche",
          description: "Garniture de saison, sauce herbes et citron.",
          priceCents: 2320,
          isSoldOut: true,
          allergens: [allergen("fish", "Poisson"), allergen("milk", "Lait")]
        })
      ]
    },
    {
      id: "menus",
      name: locale === "zh" ? "套餐" : locale === "en" ? "Set Menus" : "Menus",
      description:
        locale === "zh"
          ? "展示用结构化套餐，可选择前菜、主菜和甜点。"
          : locale === "en"
            ? "Structured demo set menu with starter, main, and dessert choices."
            : "Menu structure avec choix entree, plat et dessert.",
      sortOrder: 3,
      items: [
        item({
          id: "demo-menu-gascon",
          categoryId: "menus",
          name: "Menu gascon",
          description: "Entree, plat et dessert au choix pour une table complete.",
          priceCents: 3600,
          isRecommended: true,
          suitableForSharing: true,
          allergens: [allergen("gluten", "Gluten"), allergen("milk", "Lait"), allergen("eggs", "Oeufs")],
          modifiers: [
            modifier("demo-starter", "Entree", [
              { id: "demo-starter-salade", name: "Salade gasconne" },
              { id: "demo-starter-veloute", name: "Veloute du moment" }
            ]),
            modifier("demo-main", "Plat", [
              { id: "demo-main-confit", name: "Confit de canard" },
              { id: "demo-main-cassoulet", name: "Cassoulet", priceDeltaCents: 300 }
            ]),
            modifier("demo-dessert", "Dessert", [
              { id: "demo-dessert-pastis", name: "Pastis gascon" },
              { id: "demo-dessert-croustade", name: "Croustade aux pommes" }
            ])
          ]
        })
      ]
    },
    {
      id: "desserts",
      name: locale === "zh" ? "甜点" : locale === "en" ? "Desserts" : "Desserts",
      description:
        locale === "zh"
          ? "收尾的甜味与可分享小点。"
          : locale === "en"
            ? "Sweet finishes and shareable classics."
            : "Douceurs pour finir ou partager.",
      sortOrder: 4,
      items: [
        item({
          id: "demo-pastis",
          categoryId: "desserts",
          name: "Pastis gascon",
          description: "Pommes, pate fine, armagnac et glace vanille.",
          priceCents: 920,
          isAlcohol: true,
          allergens: [allergen("gluten", "Gluten"), allergen("milk", "Lait"), allergen("eggs", "Oeufs")]
        }),
        item({
          id: "demo-croustade",
          categoryId: "desserts",
          name: "Croustade aux pommes",
          description: "Feuilletage croustillant et caramel leger.",
          priceCents: 880,
          isRecommended: true,
          allergens: [allergen("gluten", "Gluten")]
        })
      ]
    },
    {
      id: "boissons",
      name: locale === "zh" ? "饮品" : locale === "en" ? "Drinks" : "Boissons",
      description:
        locale === "zh"
          ? "软饮与餐酒示例，付款仍在现场处理。"
          : locale === "en"
            ? "Soft drinks and table wine examples. Payment remains on site."
            : "Softs et vin de table. Le paiement reste sur place.",
      sortOrder: 5,
      items: [
        item({
          id: "demo-limonade",
          categoryId: "boissons",
          name: "Limonade artisanale",
          description: "Citron, bulles fines et service bien frais.",
          priceCents: 480,
          isNew: true
        }),
        item({
          id: "demo-vin",
          categoryId: "boissons",
          name: "Verre de vin du Sud-Ouest",
          description: "Selection maison pour accompagner les plats gascons.",
          priceCents: 650,
          isAlcohol: true,
          dietaryTags: [tag("alcohol", "Alcool", "ALCOHOL")]
        })
      ]
    }
  ];

  const recommendedItems = categories.flatMap((category) => category.items).filter((menuItem) => menuItem.isRecommended || menuItem.isSignature);

  return {
    restaurant: {
      id: "demo-au-gascon",
      slug: "au-gascon",
      name: "Au Gascon",
      defaultLocale: "fr",
      supportedLocales: ["fr", "en", "zh"],
      currency,
      timezone: "Europe/Paris"
    },
    categories,
    recommendedItems
  };
}
