import { PrismaClient, UserRole } from "@prisma/client";
import { hashPassword } from "../src/server/auth/password";

const prisma = new PrismaClient();

const DEMO_PASSWORD_FOR_LOCAL_DEV_ONLY = "demo-password-replace-before-use";
const DEMO_PASSWORD_HASH = hashPassword(DEMO_PASSWORD_FOR_LOCAL_DEV_ONLY);

const allergenRows = [
  ["gluten", "Gluten", "Gluten", "麸质"],
  ["crustaceans", "Crustaces", "Crustaceans", "甲壳类"],
  ["eggs", "Oeufs", "Eggs", "鸡蛋"],
  ["fish", "Poisson", "Fish", "鱼类"],
  ["peanuts", "Arachides", "Peanuts", "花生"],
  ["soybeans", "Soja", "Soybeans", "大豆"],
  ["milk", "Lait", "Milk", "乳制品"],
  ["nuts", "Fruits a coque", "Nuts", "坚果"],
  ["celery", "Celeri", "Celery", "芹菜"],
  ["mustard", "Moutarde", "Mustard", "芥末"],
  ["sesame", "Sesame", "Sesame", "芝麻"],
  ["sulfites", "Sulfites", "Sulfites", "亚硫酸盐"],
  ["lupin", "Lupin", "Lupin", "羽扇豆"],
  ["molluscs", "Mollusques", "Molluscs", "软体动物"]
] as const;

const dietaryRows = [
  ["pork", "Porc", "Pork", "猪肉", "protein"],
  ["beef", "Boeuf", "Beef", "牛肉", "protein"],
  ["chicken", "Poulet", "Chicken", "鸡肉", "protein"],
  ["seafood", "Fruits de mer", "Seafood", "海鲜", "protein"],
  ["vegetarian", "Vegetarien", "Vegetarian", "素食", "diet"],
  ["vegan", "Vegan", "Vegan", "纯素", "diet"],
  ["gluten-free-friendly", "Sans gluten possible", "Gluten-free friendly", "可无麸质", "diet"],
  ["halal-friendly", "Halal possible", "Halal friendly", "可清真", "diet"],
  ["spicy", "Epice", "Spicy", "辣味", "taste"],
  ["signature", "Signature", "Signature", "招牌", "badge"],
  ["alcohol", "Alcool", "Alcohol", "酒精", "restriction"]
] as const;

async function upsertCategory(restaurantId: string, sortOrder: number, translations: Record<string, { name: string; description?: string }>) {
  const existing = await prisma.category.findFirst({
    where: {
      restaurantId,
      translations: { some: { locale: "fr", name: translations.fr.name } }
    }
  });
  const category = existing
    ? await prisma.category.update({
        where: { id: existing.id },
        data: { sortOrder, isActive: true }
      })
    : await prisma.category.create({
        data: { restaurantId, sortOrder, isActive: true }
      });

  for (const [locale, row] of Object.entries(translations)) {
    await prisma.categoryTranslation.upsert({
      where: { categoryId_locale: { categoryId: category.id, locale } },
      update: row,
      create: { categoryId: category.id, locale, ...row }
    });
  }
  return category;
}

async function resetItemRelations(menuItemId: string) {
  await prisma.menuItemAllergen.deleteMany({ where: { menuItemId } });
  await prisma.menuItemTag.deleteMany({ where: { menuItemId } });
  await prisma.menuItemTranslation.deleteMany({ where: { menuItemId } });
  await prisma.menuItemImage.deleteMany({ where: { menuItemId } });
}

async function main() {
  const restaurant = await prisma.restaurant.upsert({
    where: { slug: "demo-bistro" },
    update: {
      name: "Demo Bistro",
      legalName: "Demo Bistro SARL",
      defaultLocale: "fr",
      supportedLocales: ["fr", "en", "zh"],
      currency: "EUR",
      timezone: "Europe/Paris",
      isActive: true
    },
    create: {
      slug: "demo-bistro",
      name: "Demo Bistro",
      legalName: "Demo Bistro SARL",
      defaultLocale: "fr",
      supportedLocales: ["fr", "en", "zh"],
      currency: "EUR",
      timezone: "Europe/Paris"
    }
  });

  const tax10 = await prisma.taxRate.upsert({
    where: { restaurantId_name: { restaurantId: restaurant.id, name: "TVA 10%" } },
    update: { rate: "0.1000", active: true, country: "FR" },
    create: { restaurantId: restaurant.id, name: "TVA 10%", rate: "0.1000", country: "FR" }
  });
  const tax20 = await prisma.taxRate.upsert({
    where: { restaurantId_name: { restaurantId: restaurant.id, name: "TVA 20%" } },
    update: { rate: "0.2000", active: true, country: "FR" },
    create: { restaurantId: restaurant.id, name: "TVA 20%", rate: "0.2000", country: "FR" }
  });
  const tax55 = await prisma.taxRate.upsert({
    where: { restaurantId_name: { restaurantId: restaurant.id, name: "TVA 5.5%" } },
    update: { rate: "0.0550", active: true, country: "FR" },
    create: { restaurantId: restaurant.id, name: "TVA 5.5%", rate: "0.0550", country: "FR" }
  });

  await prisma.restaurantSettings.upsert({
    where: { restaurantId: restaurant.id },
    update: {
      orderConfirmationRequired: true,
      allowGuestOrdering: true,
      defaultTaxRateId: tax10.id,
      serviceFeeEnabled: false,
      serviceFeeRate: null
    },
    create: {
      restaurantId: restaurant.id,
      orderConfirmationRequired: true,
      allowGuestOrdering: true,
      defaultTaxRateId: tax10.id,
      serviceFeeEnabled: false
    }
  });

  for (const [code, nameFr, nameEn, nameZh] of allergenRows) {
    await prisma.allergen.upsert({
      where: { code },
      update: { nameFr, nameEn, nameZh, isEuMajor: true },
      create: { code, nameFr, nameEn, nameZh, isEuMajor: true }
    });
  }

  for (const [code, nameFr, nameEn, nameZh, kind] of dietaryRows) {
    await prisma.dietaryTag.upsert({
      where: { code },
      update: { nameFr, nameEn, nameZh, kind },
      create: { code, nameFr, nameEn, nameZh, kind }
    });
  }

  const starters = await upsertCategory(restaurant.id, 10, {
    fr: { name: "Entrees", description: "Petites assiettes pour commencer." },
    en: { name: "Starters", description: "Small plates to begin with." },
    zh: { name: "前菜", description: "开胃小食。" }
  });
  const mains = await upsertCategory(restaurant.id, 20, {
    fr: { name: "Plats", description: "Plats principaux maison." },
    en: { name: "Mains", description: "House main courses." },
    zh: { name: "主菜", description: "餐厅主菜。" }
  });
  const drinks = await upsertCategory(restaurant.id, 30, {
    fr: { name: "Boissons", description: "Boissons avec et sans alcool." },
    en: { name: "Drinks", description: "Drinks with and without alcohol." },
    zh: { name: "饮品", description: "酒精与非酒精饮品。" }
  });
  const desserts = await upsertCategory(restaurant.id, 40, {
    fr: { name: "Desserts", description: "Douceurs de fin de repas." },
    en: { name: "Desserts", description: "Sweet endings." },
    zh: { name: "甜点", description: "餐后甜品。" }
  });

  const allergenByCode = Object.fromEntries((await prisma.allergen.findMany()).map((row) => [row.code, row]));
  const tagByCode = Object.fromEntries((await prisma.dietaryTag.findMany()).map((row) => [row.code, row]));

  type DemoMenuItem = {
    sku: string;
    categoryId: string;
    taxRateId: string;
    basePriceCents: number;
    isRecommended?: boolean;
    isSignature?: boolean;
    isSoldOut?: boolean;
    isAlcohol?: boolean;
    estimatedPrepMinutes?: number;
    suitableForKids?: boolean;
    suitableForSharing?: boolean;
    allergens: string[];
    tags: string[];
    translations: Record<string, { name: string; description: string; highlights?: string }>;
  };

  const items: DemoMenuItem[] = [
    {
      sku: "ENT-SOUP-ONION",
      categoryId: starters.id,
      taxRateId: tax10.id,
      basePriceCents: 850,
      isRecommended: true,
      isSignature: true,
      estimatedPrepMinutes: 10,
      suitableForSharing: true,
      allergens: ["gluten", "milk"],
      tags: ["vegetarian", "signature"],
      translations: {
        fr: { name: "Soupe a l'oignon", description: "Soupe gratinee au fromage.", highlights: "Classique maison" },
        en: { name: "French onion soup", description: "Gratinated onion soup with cheese.", highlights: "House classic" },
        zh: { name: "法式洋葱汤", description: "奶酪焗洋葱汤。", highlights: "招牌经典" }
      }
    },
    {
      sku: "ENT-SALAD-GOAT",
      categoryId: starters.id,
      taxRateId: tax10.id,
      basePriceCents: 980,
      suitableForKids: true,
      allergens: ["milk", "nuts", "mustard"],
      tags: ["vegetarian"],
      translations: {
        fr: { name: "Salade de chevre chaud", description: "Salade, chevre chaud, noix et vinaigrette moutarde." },
        en: { name: "Warm goat cheese salad", description: "Salad, warm goat cheese, walnuts and mustard dressing." },
        zh: { name: "热山羊奶酪沙拉", description: "沙拉、热山羊奶酪、核桃和芥末酱。" }
      }
    },
    {
      sku: "MAIN-STEAK-FRITES",
      categoryId: mains.id,
      taxRateId: tax10.id,
      basePriceCents: 1890,
      isSignature: true,
      estimatedPrepMinutes: 18,
      allergens: ["milk"],
      tags: ["beef", "signature"],
      translations: {
        fr: { name: "Steak frites", description: "Piece de boeuf, frites maison et sauce au poivre." },
        en: { name: "Steak frites", description: "Beef steak, house fries and pepper sauce." },
        zh: { name: "牛排薯条", description: "牛排、手工薯条和胡椒酱。" }
      }
    },
    {
      sku: "MAIN-FISH-SEASON",
      categoryId: mains.id,
      taxRateId: tax10.id,
      basePriceCents: 2090,
      isSoldOut: true,
      estimatedPrepMinutes: 20,
      allergens: ["fish", "milk"],
      tags: ["seafood"],
      translations: {
        fr: { name: "Poisson du jour", description: "Selon arrivage, legumes de saison." },
        en: { name: "Fish of the day", description: "Market fish with seasonal vegetables." },
        zh: { name: "当日鲜鱼", description: "时令鲜鱼配季节蔬菜。" }
      }
    },
    {
      sku: "DRINK-WINE-RED",
      categoryId: drinks.id,
      taxRateId: tax20.id,
      basePriceCents: 620,
      isAlcohol: true,
      allergens: ["sulfites"],
      tags: ["alcohol"],
      translations: {
        fr: { name: "Verre de vin rouge", description: "Vin rouge maison, 12 cl." },
        en: { name: "Glass of red wine", description: "House red wine, 12 cl." },
        zh: { name: "杯装红酒", description: "餐厅红酒，12 cl。" }
      }
    },
    {
      sku: "DRINK-SPARKLING-WATER",
      categoryId: drinks.id,
      taxRateId: tax55.id,
      basePriceCents: 420,
      suitableForKids: true,
      allergens: [],
      tags: [],
      translations: {
        fr: { name: "Eau petillante", description: "Eau petillante fraiche, 50 cl." },
        en: { name: "Sparkling water", description: "Chilled sparkling water, 50 cl." },
        zh: { name: "气泡水", description: "冰镇气泡水，50 cl。" }
      }
    },
    {
      sku: "MAIN-VEGAN-RATATOUILLE",
      categoryId: mains.id,
      taxRateId: tax10.id,
      basePriceCents: 1490,
      isRecommended: true,
      estimatedPrepMinutes: 15,
      suitableForKids: true,
      allergens: ["celery"],
      tags: ["vegan", "vegetarian"],
      translations: {
        fr: { name: "Ratatouille maison", description: "Legumes mijotes, herbes de Provence et riz." },
        en: { name: "House ratatouille", description: "Stewed vegetables, Provence herbs and rice." },
        zh: { name: "普罗旺斯炖菜", description: "慢炖蔬菜、普罗旺斯香草和米饭。" }
      }
    },
    {
      sku: "DESSERT-CREME-BRULEE",
      categoryId: desserts.id,
      taxRateId: tax55.id,
      basePriceCents: 760,
      isRecommended: true,
      suitableForKids: true,
      allergens: ["eggs", "milk"],
      tags: ["vegetarian"],
      translations: {
        fr: { name: "Creme brulee", description: "Creme vanille, caramel craquant." },
        en: { name: "Creme brulee", description: "Vanilla custard with crisp caramel." },
        zh: { name: "焦糖布丁", description: "香草奶油布丁配脆焦糖。" }
      }
    }
  ];

  for (const [index, item] of items.entries()) {
    const menuItem = await prisma.menuItem.upsert({
      where: { restaurantId_sku: { restaurantId: restaurant.id, sku: item.sku } },
      update: {
        categoryId: item.categoryId,
        taxRateId: item.taxRateId,
        basePriceCents: item.basePriceCents,
        currency: "EUR",
        sortOrder: (index + 1) * 10,
        isActive: true,
        isSoldOut: Boolean(item.isSoldOut),
        isRecommended: Boolean(item.isRecommended),
        isSignature: Boolean(item.isSignature),
        isAlcohol: Boolean(item.isAlcohol),
        estimatedPrepMinutes: item.estimatedPrepMinutes,
        suitableForKids: Boolean(item.suitableForKids),
        suitableForSharing: Boolean(item.suitableForSharing)
      },
      create: {
        restaurantId: restaurant.id,
        categoryId: item.categoryId,
        taxRateId: item.taxRateId,
        sku: item.sku,
        basePriceCents: item.basePriceCents,
        currency: "EUR",
        sortOrder: (index + 1) * 10,
        isActive: true,
        isSoldOut: Boolean(item.isSoldOut),
        isRecommended: Boolean(item.isRecommended),
        isSignature: Boolean(item.isSignature),
        isAlcohol: Boolean(item.isAlcohol),
        estimatedPrepMinutes: item.estimatedPrepMinutes,
        suitableForKids: Boolean(item.suitableForKids),
        suitableForSharing: Boolean(item.suitableForSharing)
      }
    });

    await resetItemRelations(menuItem.id);
    for (const [locale, translation] of Object.entries(item.translations)) {
      await prisma.menuItemTranslation.create({
        data: {
          menuItemId: menuItem.id,
          locale,
          name: translation.name,
          description: translation.description,
          highlights: translation.highlights
        }
      });
    }
    await prisma.menuItemImage.create({
      data: {
        menuItemId: menuItem.id,
        url: `/demo/menu/${item.sku.toLowerCase()}.jpg`,
        alt: item.translations.fr.name,
        sortOrder: 1,
        isPrimary: true
      }
    });
    for (const allergenCode of item.allergens) {
      await prisma.menuItemAllergen.create({
        data: { menuItemId: menuItem.id, allergenId: allergenByCode[allergenCode].id }
      });
    }
    for (const tagCode of item.tags) {
      await prisma.menuItemTag.create({
        data: { menuItemId: menuItem.id, tagId: tagByCode[tagCode].id }
      });
    }
  }

  const tableRows = [
    { code: "T01", label: "Table 1", zone: "Salle", seats: 2 },
    { code: "T02", label: "Table 2", zone: "Salle", seats: 4 },
    { code: "TER01", label: "Terrasse 1", zone: "Terrasse", seats: 2 }
  ];
  for (const tableRow of tableRows) {
    const table = await prisma.diningTable.upsert({
      where: { restaurantId_code: { restaurantId: restaurant.id, code: tableRow.code } },
      update: { ...tableRow, isActive: true },
      create: { restaurantId: restaurant.id, ...tableRow, isActive: true }
    });
    await prisma.qRCode.upsert({
      where: { code: `${restaurant.slug}-${table.code}` },
      update: {
        restaurantId: restaurant.id,
        tableId: table.id,
        url: `/fr/r/${restaurant.slug}/t/${table.code}`,
        status: "ACTIVE"
      },
      create: {
        restaurantId: restaurant.id,
        tableId: table.id,
        code: `${restaurant.slug}-${table.code}`,
        url: `/fr/r/${restaurant.slug}/t/${table.code}`,
        status: "ACTIVE"
      }
    });
  }

  const users = [
    { email: "owner@example.invalid", name: "Demo Owner", role: UserRole.OWNER },
    { email: "waiter@example.invalid", name: "Demo Waiter", role: UserRole.WAITER },
    { email: "kitchen@example.invalid", name: "Demo Kitchen", role: UserRole.KITCHEN }
  ];
  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: { restaurantId: restaurant.id, name: user.name, role: user.role, passwordHash: DEMO_PASSWORD_HASH, isActive: true },
      create: {
        restaurantId: restaurant.id,
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash: DEMO_PASSWORD_HASH,
        isActive: true
      }
    });
  }

  console.log({
    restaurant: restaurant.slug,
    taxRates: ["TVA 10%", "TVA 20%", "TVA 5.5%"],
    menuItems: items.length,
    tables: tableRows.length
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
