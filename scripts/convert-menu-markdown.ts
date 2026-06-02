import { readFile, writeFile } from "node:fs/promises";

type Args = {
  fr: string;
  zh?: string;
  output: string;
  restaurantSlug: string;
};

type ParsedItem = {
  categoryKey: string;
  categoryNameFr: string;
  subsectionFr?: string;
  name: string;
  description: string;
  price: string;
  modelingNote?: string;
};

type CategoryDefinition = {
  key: string;
  fr: string;
  en: string;
  zh: string;
  sortOrder: number;
};

type ImportItem = {
  sku: string;
  categoryKey: string;
  price: string;
  priceCents: number;
  taxRateName: string;
  sortOrder: number;
  flags: {
    isActive: boolean;
    isSoldOut?: boolean;
    isRecommended?: boolean;
    isSignature?: boolean;
    isNew?: boolean;
    isAlcohol?: boolean;
  };
  spiceLevel: number;
  estimatedPrepMinutes?: number;
  suitableForKids: boolean;
  suitableForSharing: boolean;
  allergens: string[];
  dietaryTags: string[];
  translations: {
    fr: { name: string; description: string; highlights?: string; recommendationReason?: string };
    en: { name: string; description: string; highlights?: string; recommendationReason?: string };
    zh: { name: string; description: string; highlights?: string; recommendationReason?: string };
  };
};

const CATEGORY_DEFINITIONS: CategoryDefinition[] = [
  { key: "menus", fr: "Menus", en: "Menus", zh: "套餐", sortOrder: 10 },
  { key: "starters", fr: "Nos entrees", en: "Starters", zh: "单点前菜", sortOrder: 20 },
  { key: "mains", fr: "Nos plats", en: "Mains", zh: "单点主菜", sortOrder: 30 },
  { key: "sides", fr: "Accompagnements", en: "Sides", zh: "配菜", sortOrder: 35 },
  { key: "sauces", fr: "Sauces maison", en: "House sauces", zh: "自制酱汁", sortOrder: 36 },
  { key: "fish", fr: "Nos poissons", en: "Fish", zh: "鱼类", sortOrder: 40 },
  { key: "burgers-kids", fr: "Hamburgers et menu enfant", en: "Burgers and kids menu", zh: "汉堡与儿童餐", sortOrder: 50 },
  { key: "desserts", fr: "Desserts", en: "Desserts", zh: "甜品", sortOrder: 60 },
  { key: "softs", fr: "Softs", en: "Soft drinks", zh: "无酒精饮品", sortOrder: 70 },
  { key: "mocktails", fr: "Mocktails", en: "Mocktails", zh: "无酒精鸡尾酒", sortOrder: 80 },
  { key: "hot-drinks", fr: "La cafetteria", en: "Hot drinks", zh: "咖啡与热饮", sortOrder: 90 },
  { key: "irish-coffee", fr: "Irish coffee", en: "Irish coffee", zh: "Irish coffee", sortOrder: 100 },
  { key: "digestifs", fr: "Digestifs", en: "Digestifs", zh: "餐后酒", sortOrder: 110 },
  { key: "wines-by-glass", fr: "Vin au verre 16cl", en: "Wine by the glass", zh: "杯装葡萄酒", sortOrder: 120 },
  { key: "wines-bottles", fr: "Vins en bouteille", en: "Bottled wines", zh: "瓶装葡萄酒", sortOrder: 130 }
];

const CATEGORY_BY_KEY = new Map(CATEGORY_DEFINITIONS.map((category) => [category.key, category]));

function parseArgs(argv: string[]): Args {
  const args: Partial<Args> = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") continue;
    if (arg === "--fr") {
      args.fr = argv[index + 1];
      index += 1;
      continue;
    }
    if (arg === "--zh") {
      args.zh = argv[index + 1];
      index += 1;
      continue;
    }
    if (arg === "--output") {
      args.output = argv[index + 1];
      index += 1;
      continue;
    }
    if (arg === "--restaurant") {
      args.restaurantSlug = argv[index + 1];
      index += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }
  if (!args.fr) throw new Error("--fr is required");
  if (!args.output) throw new Error("--output is required");
  if (!args.restaurantSlug) throw new Error("--restaurant is required");
  return args as Args;
}

function categoryForHeading(level: number, heading: string, currentCategoryKey: string): string {
  const normalized = removeAccents(heading).toLowerCase();
  if (level === 2 && normalized.startsWith("menus")) return "menus";
  if (heading.includes("套餐")) return "menus";
  if (normalized.includes("nos entrees")) return "starters";
  if (heading.includes("单点前菜")) return "starters";
  if (normalized.includes("nos plats")) return "mains";
  if (heading.includes("单点主菜")) return "mains";
  if (normalized.includes("accompagnements") || normalized.includes("supplement avec vos entrees")) return "sides";
  if (heading.includes("前菜加配") || heading.includes("自制配菜")) return "sides";
  if (normalized.includes("sauces maison")) return "sauces";
  if (heading.includes("自制酱汁")) return "sauces";
  if (normalized.includes("nos poissons")) return "fish";
  if (heading.includes("鱼类")) return "fish";
  if (normalized.includes("hamburgers")) return "burgers-kids";
  if (heading.includes("汉堡")) return "burgers-kids";
  if (normalized === "desserts") return "desserts";
  if (heading === "甜品") return "desserts";
  if (normalized.includes("softs")) return "softs";
  if (heading.includes("无酒精饮品")) return "softs";
  if (normalized.includes("mocktails")) return "mocktails";
  if (heading.includes("无酒精鸡尾酒")) return "mocktails";
  if (normalized.includes("cafetteria")) return "hot-drinks";
  if (heading.includes("咖啡与热饮")) return "hot-drinks";
  if (normalized.includes("irish coffee")) return "irish-coffee";
  if (normalized.includes("digestifs") || normalized.includes("whisky") || normalized.includes("rhum")) return "digestifs";
  if (heading.includes("餐后酒") || heading.includes("威士忌") || heading.includes("朗姆酒")) return "digestifs";
  if (normalized.includes("vin au verre") || normalized.includes("verre de")) return "wines-by-glass";
  if (heading.includes("杯装葡萄酒")) return "wines-by-glass";
  if (heading.includes("瓶装葡萄酒")) return "wines-bottles";
  if (
    currentCategoryKey === "wines-bottles" &&
    (heading.includes("红葡萄酒") || heading.includes("干白葡萄酒") || heading.includes("甜白葡萄酒") || heading.includes("桃红葡萄酒"))
  ) {
    return "wines-bottles";
  }
  if (normalized.includes("vins en bouteille") || normalized.includes("vins rouges") || normalized.includes("vins blancs") || normalized.includes("vins roses") || normalized.includes("vins moelleux")) {
    return "wines-bottles";
  }
  return currentCategoryKey;
}

function removeAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function slugify(value: string): string {
  const slug = removeAccents(value)
    .toUpperCase()
    .replace(/&/g, " ET ")
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  return slug || "ITEM";
}

function parsePriceToCents(price: string): number {
  const normalized = price.replace(/\s/g, "").replace(",", ".");
  const [euros, cents = ""] = normalized.split(".");
  return Number(euros) * 100 + Number(`${cents}00`.slice(0, 2));
}

function cleanMarkdownText(value: string): string {
  return value.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

function draftEnglishText(value: string): string {
  const replacements: Array<[RegExp, string]> = [
    [/Allergenes a verifier par le restaurant avant import definitif\./gi, "Allergens must be verified by the restaurant before final import."],
    [/Modeling note: Split from slash or multi-price source row\./gi, "Modeling note: split from a slash or multi-price source row."],
    [/Modeling note: Expanded from priced group heading\./gi, "Modeling note: expanded from a priced group heading."],
    [/Section: Nos accompagnements maison\./gi, "Section: house sides."],
    [/Section: Supplément avec vos entrées\./gi, "Section: starter supplement."],
    [/Section: Nos sauces maison\./gi, "Section: house sauces."],
    [/Section: Softs\./gi, "Section: soft drinks."],
    [/Section: Vins rouges 75cl — Les régionaux\./gi, "Section: regional red wines 75cl."],
    [/Section: Vins rouges 75cl — Bordeaux\./gi, "Section: Bordeaux red wines 75cl."],
    [/Section: Vins rouges 75cl — Vallée du Rhône\./gi, "Section: Rhône Valley red wines 75cl."],
    [/Section: Vins rouges 75cl — Loire\./gi, "Section: Loire red wines 75cl."],
    [/Section: Vins rouges 75cl — Beaujolais \/ Bourgogne\./gi, "Section: Beaujolais / Burgundy red wines 75cl."],
    [/Section: Vins rouges 37,5cl\./gi, "Section: red wines 37.5cl."],
    [/Section: Vins rosés 37,5cl\./gi, "Section: rosé wines 37.5cl."],
    [/Section: Vins rouges 50cl\./gi, "Section: red wines 50cl."],
    [/Section: Vins blancs secs 75cl\./gi, "Section: dry white wines 75cl."],
    [/Section: Vins moelleux 75cl\./gi, "Section: sweet white wines 75cl."],
    [/Section: Vins rosés 75cl\./gi, "Section: rosé wines 75cl."],
    [/Entrées au choix/gi, "Starter choices"],
    [/Plats au choix/gi, "Main course choices"],
    [/Desserts au choix/gi, "Dessert choices"],
    [/Menu fixe avec choix selon la carte\./gi, "Fixed menu with choices from the menu."],
    [/salade verte/gi, "green salad"],
    [/lardons/gi, "bacon bits"],
    [/toasts chèvre/gi, "goat cheese toasts"],
    [/gésiers confits/gi, "confit duck gizzards"],
    [/Poulet pané/gi, "breaded chicken"],
    [/sauce aïoli/gi, "aioli sauce"],
    [/Rillettes de canard maison/gi, "house duck rillettes"],
    [/Confit de canard maison/gi, "house duck confit"],
    [/Confit de canard à l’orange maison/gi, "house orange duck confit"],
    [/Faux filet de bœuf/gi, "sirloin steak"],
    [/Onglet de bœuf/gi, "hanger steak"],
    [/Bavette d’aloyau de bœuf/gi, "flank steak"],
    [/Tartare de saumon avocat/gi, "salmon and avocado tartare"],
    [/Tartare de bœuf préparé par nos soins/gi, "house-prepared beef tartare"],
    [/Panna cotta/gi, "panna cotta"],
    [/Coupe de glaces ou sorbets/gi, "ice cream or sorbet cup"],
    [/Dessert du moment/gi, "dessert of the day"],
    [/Salade gasconne/gi, "Gascon salad"],
    [/foie gras/gi, "foie gras"],
    [/noix/gi, "walnuts"],
    [/jambon de magret/gi, "duck breast ham"],
    [/Foie frais poêlé/gi, "pan-seared fresh foie gras"],
    [/poivre vert/gi, "green pepper"],
    [/Tempura de gambas/gi, "prawn tempura"],
    [/sauce tomate/gi, "tomato sauce"],
    [/Salade Océane/gi, "ocean salad"],
    [/saumon gravlax/gi, "gravlax salmon"],
    [/tataki de thon/gi, "tuna tataki"],
    [/sauce teriyaki/gi, "teriyaki sauce"],
    [/Œuf poché/gi, "poached egg"],
    [/poêlée de champignons de Paris/gi, "sautéed button mushrooms"],
    [/6 escargots farcis/gi, "6 stuffed snails"],
    [/12 escargots farcis/gi, "12 stuffed snails"],
    [/Cassoulet du chef/gi, "chef's cassoulet"],
    [/saucisse de Toulouse/gi, "Toulouse sausage"],
    [/saucisses de Toulouse/gi, "Toulouse sausages"],
    [/magret de canard/gi, "duck breast"],
    [/Civet de canard du chef/gi, "chef's duck stew"],
    [/sauce marchand de vin/gi, "red wine sauce"],
    [/Aiguillettes de canard/gi, "duck strips"],
    [/Souris d’agneau/gi, "lamb shank"],
    [/Seiche à la plancha/gi, "grilled cuttlefish"],
    [/en persillade/gi, "with parsley and garlic"],
    [/persillade/gi, "parsley and garlic"],
    [/Saumon frais grillé/gi, "grilled fresh salmon"],
    [/Cabillaud frais rôti/gi, "roasted fresh cod"],
    [/Foie gras de canard maison au torchon/gi, "house duck foie gras au torchon"],
    [/Salade Cœurs de canard/gi, "duck heart salad"],
    [/Assiette Gourmande gasconne/gi, "Gascon gourmet plate"],
    [/Filet de rouget/gi, "red mullet fillet"],
    [/vierge de légumes/gi, "vegetable vierge sauce"],
    [/Dorade royale entière grillée/gi, "whole grilled sea bream"],
    [/Eau minérale/gi, "mineral water"],
    [/Jus de fruits/gi, "fruit juice"],
    [/Thé, infusions/gi, "tea, herbal infusions"],
    [/Grand crème/gi, "large coffee with cream"],
    [/Café allongé/gi, "long coffee"],
    [/Café noisette/gi, "coffee with a dash of milk"],
    [/Café double/gi, "double espresso"],
    [/Café gourmand/gi, "gourmet coffee"],
    [/Thé gourmand/gi, "gourmet tea"],
    [/miel et thym/gi, "honey and thyme"],
    [/Roquefort AOP/gi, "AOP Roquefort"],
    [/Échalotes confites/gi, "confit shallots"],
    [/Échalotes/gi, "shallots"],
    [/Frites maison/gi, "house fries"],
    [/Ratatouille maison/gi, "house ratatouille"],
    [/Gratin de pomme de terre maison/gi, "house potato gratin"],
    [/Assiette végétarienne/gi, "vegetarian plate"],
    [/légumes/gi, "vegetables"],
    [/riz/gi, "rice"],
    [/salade/gi, "salad"],
    [/maison/gi, "house-made"],
    [/env\./gi, "approx."]
  ];
  let result = value;
  for (const [pattern, replacement] of replacements) {
    result = result.replace(pattern, replacement);
  }
  return result.replace(/\s+/g, " ").trim();
}

function splitNameAndDescription(value: string): { name: string; description: string } {
  const cleaned = cleanMarkdownText(value);
  const colonIndex = cleaned.indexOf(":");
  if (colonIndex > 0 && colonIndex < 80) {
    return {
      name: cleaned.slice(0, colonIndex).trim(),
      description: cleaned.slice(colonIndex + 1).trim()
    };
  }
  return { name: cleaned, description: "" };
}

function categoryForPricedGroup(name: string, fallbackCategoryKey: string): string {
  const normalized = removeAccents(name).toLowerCase();
  if (normalized.includes("accompagnement") || normalized.includes("supplement avec vos entrees")) return "sides";
  if (name.includes("前菜加配") || name.includes("自制配菜")) return "sides";
  if (normalized.includes("sauce")) return "sauces";
  if (name.includes("酱汁")) return "sauces";
  return fallbackCategoryKey;
}

function parsePriceVariants(priceText: string): string[] {
  return priceText
    .split("/")
    .map((part) => part.replace(/€/g, "").trim())
    .filter(Boolean);
}

function splitSlashVariants(name: string): string[] {
  const protectedName = name
    .replace(/citron \/ citron vert/gi, "citron-citron vert")
    .replace(/茶\s+\/\s+花草茶/g, "茶、花草茶");
  return protectedName
    .split(/\s+\/\s+/)
    .map((part) => part.replace(/citron-citron vert/gi, "citron / citron vert").trim())
    .filter(Boolean);
}

function expandPricedItem(
  nameText: string,
  priceText: string,
  base: Omit<ParsedItem, "name" | "description" | "price">
): ParsedItem[] {
  const priceVariants = parsePriceVariants(priceText);
  const nameVariants = splitSlashVariants(nameText);
  if (priceVariants.length > 1 || nameVariants.length > 1) {
    const count = Math.max(priceVariants.length, nameVariants.length);
    return Array.from({ length: count }, (_, index) => {
      const nameSource = nameVariants[index] ?? nameVariants[0] ?? nameText;
      const price = priceVariants[index] ?? priceVariants[0];
      const { name, description } = splitNameAndDescription(nameSource);
      return {
        ...base,
        name,
        description,
        price,
        modelingNote: "Split from slash or multi-price source row."
      };
    });
  }

  const { name, description } = splitNameAndDescription(nameText);
  return [{ ...base, name, description, price: priceVariants[0] ?? priceText }];
}

function parseMenuMarkdown(markdown: string): ParsedItem[] {
  const lines = markdown.split(/\r?\n/);
  const items: ParsedItem[] = [];
  let currentCategoryKey = "menus";
  let currentHeading = "Menus";
  let currentSubsection: string | undefined;
  let lastItem: ParsedItem | undefined;
  let groupPrice: string | undefined;
  let groupName: string | undefined;
  let groupCategoryKey: string | undefined;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line === "---" || line.startsWith(">")) continue;

    const headingMatch = /^(#{2,3})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const heading = cleanMarkdownText(headingMatch[2]);
      currentCategoryKey = categoryForHeading(level, heading, currentCategoryKey);
      currentHeading = CATEGORY_BY_KEY.get(currentCategoryKey)?.fr ?? heading;
      currentSubsection = level === 3 ? heading.replace(/\s+—\s+.+$/, "") : undefined;
      groupPrice = undefined;
      groupName = undefined;
      groupCategoryKey = undefined;

      const pricedHeading = /^(.+?)\s*—\s*((?:\d+(?:,\d{1,2})?€?)(?:\s*\/\s*\d+(?:,\d{1,2})?€?)*)/.exec(heading);
      if (pricedHeading) {
        const pricedCategoryKey = categoryForPricedGroup(pricedHeading[1], currentCategoryKey);
        groupName = cleanMarkdownText(pricedHeading[1]);
        groupPrice = pricedCategoryKey === "sides" ? parsePriceVariants(pricedHeading[2])[0] : undefined;
        groupCategoryKey = pricedCategoryKey === "sides" ? pricedCategoryKey : undefined;
        const expanded = expandPricedItem(pricedHeading[1], pricedHeading[2], {
          categoryKey: pricedCategoryKey,
          categoryNameFr: CATEGORY_BY_KEY.get(pricedCategoryKey)?.fr ?? currentHeading,
          subsectionFr: undefined
        }).map((item) => ({
          ...item,
          description: item.description || (pricedCategoryKey === "menus" || pricedCategoryKey === "burgers-kids" ? "Menu fixe avec choix selon la carte." : `Section: ${groupName}.`)
        }));
        if (pricedCategoryKey === "sides") {
          lastItem = undefined;
        } else {
          lastItem = expanded.at(-1);
          items.push(...expanded);
        }
      }
      continue;
    }

    const boldPricedMatch = /^\*\*(.+?)\s*—\s*((?:\d+(?:,\d{1,2})?€?)(?:\s*\/\s*\d+(?:,\d{1,2})?€?)*)\*\*$/.exec(line);
    if (boldPricedMatch) {
      const pricedCategoryKey = categoryForPricedGroup(boldPricedMatch[1], currentCategoryKey);
      groupName = cleanMarkdownText(boldPricedMatch[1]);
      groupPrice = pricedCategoryKey === "sides" ? parsePriceVariants(boldPricedMatch[2])[0] : undefined;
      groupCategoryKey = pricedCategoryKey === "sides" ? pricedCategoryKey : undefined;
      const expanded = expandPricedItem(boldPricedMatch[1], boldPricedMatch[2], {
        categoryKey: pricedCategoryKey,
        categoryNameFr: CATEGORY_BY_KEY.get(pricedCategoryKey)?.fr ?? currentHeading,
        subsectionFr: currentSubsection
      }).map((item) => ({
        ...item,
        description: item.description || (pricedCategoryKey === "burgers-kids" ? "Menu fixe avec choix selon la carte." : `Section: ${groupName}.`)
      }));
      if (pricedCategoryKey === "sides") {
        lastItem = undefined;
      } else {
        lastItem = expanded.at(-1);
        items.push(...expanded);
      }
      continue;
    }

    const bulletMatch = /^-\s+(.+)$/.exec(line);
    if (bulletMatch) {
      const bullet = bulletMatch[1];
      const priceMatch = /^(.+?)\s*—\s*((?:\d+(?:,\d{1,2})?€?)(?:\s*\/\s*\d+(?:,\d{1,2})?€?)*)/.exec(bullet);
      if (!priceMatch) {
        if (groupPrice && groupName && groupCategoryKey) {
          const { name, description } = splitNameAndDescription(bullet);
          lastItem = {
            categoryKey: groupCategoryKey,
            categoryNameFr: CATEGORY_BY_KEY.get(groupCategoryKey)?.fr ?? currentHeading,
            subsectionFr: groupName,
            name,
            description: description || `Option de ${groupName}.`,
            price: groupPrice,
            modelingNote: "Expanded from priced group heading."
          };
          items.push(lastItem);
          continue;
        }
        if (lastItem && (lastItem.categoryKey === "menus" || lastItem.categoryKey === "burgers-kids")) {
          lastItem.description = `${lastItem.description} ${cleanMarkdownText(bullet)}`.trim();
        }
        continue;
      }
      const expanded = expandPricedItem(priceMatch[1], priceMatch[2], {
        categoryKey: currentCategoryKey,
        categoryNameFr: currentHeading,
        subsectionFr: currentSubsection
      });
      lastItem = expanded.at(-1);
      items.push(...expanded);
      continue;
    }

    if (lastItem && !line.startsWith("#")) {
      lastItem.description = `${lastItem.description} ${cleanMarkdownText(line)}`.trim();
    }
  }

  return items;
}

function inferAlcohol(item: ParsedItem): boolean {
  const text = removeAccents(`${item.categoryKey} ${item.categoryNameFr} ${item.subsectionFr ?? ""} ${item.name} ${item.description}`).toLowerCase();
  return (
    item.categoryKey === "digestifs" ||
    item.categoryKey === "irish-coffee" ||
    item.categoryKey === "wines-by-glass" ||
    item.categoryKey === "wines-bottles" ||
    /\b(vin|whisky|rhum|armagnac|calvados|baileys|cointreau|limoncello|amaretto|manzana|get 27|get 31|irish)\b/.test(text)
  );
}

function inferTags(item: ParsedItem, alcohol: boolean): string[] {
  const text = removeAccents(`${item.name} ${item.description} ${item.categoryNameFr}`).toLowerCase();
  const tags = new Set<string>();
  if (alcohol) tags.add("alcohol");
  if (text.includes("vegetar")) tags.add("vegetarian");
  if (text.includes("boeuf") || text.includes("entrecote") || text.includes("hampe") || text.includes("bavette") || text.includes("tartare de boeuf")) {
    tags.add("beef");
  }
  if (text.includes("poulet")) tags.add("chicken");
  if (text.includes("saumon") || text.includes("gambas") || text.includes("poisson") || text.includes("cabillaud") || text.includes("dorade") || text.includes("seiche") || text.includes("rouget") || text.includes("thon")) {
    tags.add("seafood");
  }
  if (text.includes("porc") || text.includes("lardons") || text.includes("jambon") || text.includes("serrano")) tags.add("pork");
  if (text.includes("signature") || text.includes("gascon")) tags.add("signature");
  return Array.from(tags);
}

function inferAllergens(item: ParsedItem): string[] {
  const text = removeAccents(`${item.name} ${item.description}`).toLowerCase();
  const allergens = new Set<string>();
  if (text.includes("chevre") || text.includes("fromage") || text.includes("roquefort") || text.includes("cheddar") || text.includes("emmental") || text.includes("creme") || text.includes("glace")) allergens.add("milk");
  if (text.includes("oeuf")) allergens.add("eggs");
  if (text.includes("noix")) allergens.add("nuts");
  if (text.includes("moutarde")) allergens.add("mustard");
  if (text.includes("saumon") || text.includes("poisson") || text.includes("cabillaud") || text.includes("dorade") || text.includes("rouget") || text.includes("thon")) allergens.add("fish");
  if (text.includes("gambas")) allergens.add("crustaceans");
  if (text.includes("escargot")) allergens.add("molluscs");
  if (text.includes("crouton") || text.includes("toast") || text.includes("burger") || text.includes("hambur") || text.includes("ravioli") || text.includes("baba") || text.includes("croustade")) allergens.add("gluten");
  if (inferAlcohol(item)) allergens.add("sulfites");
  return Array.from(allergens);
}

function uniqueName(name: string, seen: Map<string, number>, context?: string): string {
  const key = name.toLowerCase();
  const count = seen.get(key) ?? 0;
  seen.set(key, count + 1);
  if (count === 0) return name;
  return `${name} (${context ?? `variante ${count + 1}`})`;
}

function buildImportItems(frItems: ParsedItem[], zhItems: ParsedItem[]): ImportItem[] {
  const seenSku = new Map<string, number>();
  const seenFrNames = new Map<string, number>();
  const seenZhNames = new Map<string, number>();

  return frItems.map((item, index) => {
    const zh = zhItems[index];
    const alcohol = inferAlcohol(item);
    const baseSku = `${slugify(item.categoryKey)}-${slugify(item.name)}`;
    const skuCount = seenSku.get(baseSku) ?? 0;
    seenSku.set(baseSku, skuCount + 1);
    const sku = skuCount === 0 ? baseSku : `${baseSku}-${skuCount + 1}`;
    const context = item.subsectionFr ?? item.categoryNameFr;
    const frName = uniqueName(item.name, seenFrNames, context);
    const zhName = uniqueName(zh?.name ?? item.name, seenZhNames, zh?.subsectionFr ?? context);
    const frDescriptionParts = [
      item.description,
      item.subsectionFr ? `Section: ${item.subsectionFr}.` : "",
      item.modelingNote ? `Modeling note: ${item.modelingNote}` : "",
      "Allergenes a verifier par le restaurant avant import definitif."
    ].filter(Boolean);
    const zhDescriptionParts = [
      zh?.description ?? "",
      zh?.subsectionFr ? `栏目：${zh.subsectionFr}。` : "",
      item.modelingNote ? `建模备注：${item.modelingNote}` : "",
      "过敏原需由餐厅确认后再正式导入。"
    ].filter(Boolean);
    const enName = draftEnglishText(frName);
    const enDescription = `${draftEnglishText(frDescriptionParts.join(" "))} English draft requires restaurant review.`;

    return {
      sku,
      categoryKey: item.categoryKey,
      price: item.price,
      priceCents: parsePriceToCents(item.price),
      taxRateName: alcohol ? "TVA 20%" : "TVA 10%",
      sortOrder: (index + 1) * 10,
      flags: {
        isActive: true,
        isRecommended: item.categoryKey === "menus" || /gascon|cassoulet|foie gras|magret/i.test(removeAccents(item.name)),
        isSignature: /gascon|cassoulet|foie gras|magret/i.test(removeAccents(item.name)),
        isAlcohol: alcohol
      },
      spiceLevel: 0,
      suitableForKids: /menu enfant|sirop|glace|dessert|panna cotta/i.test(removeAccents(`${item.name} ${item.description}`)),
      suitableForSharing: item.categoryKey === "starters" || item.categoryKey === "desserts",
      allergens: inferAllergens(item),
      dietaryTags: inferTags(item, alcohol),
      translations: {
        fr: {
          name: frName,
          description: frDescriptionParts.join(" ")
        },
        en: {
          name: enName,
          description: enDescription,
          highlights: "English draft requires restaurant review."
        },
        zh: {
          name: zhName,
          description: zhDescriptionParts.join(" ")
        }
      }
    };
  });
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const [frMarkdown, zhMarkdown] = await Promise.all([readFile(args.fr, "utf8"), args.zh ? readFile(args.zh, "utf8") : Promise.resolve("")]);
  const frItems = parseMenuMarkdown(frMarkdown);
  const zhItems = zhMarkdown ? parseMenuMarkdown(zhMarkdown) : [];
  if (process.env.DEBUG_MENU_CONVERT === "1") {
    const countByCategory = (items: ParsedItem[]) =>
      items.reduce<Record<string, number>>((counts, item) => {
        counts[item.categoryKey] = (counts[item.categoryKey] ?? 0) + 1;
        return counts;
      }, {});
    console.log({ fr: countByCategory(frItems), zh: countByCategory(zhItems), frItems: frItems.length, zhItems: zhItems.length });
  }
  const items = buildImportItems(frItems, zhItems);
  const document = {
    restaurantSlug: args.restaurantSlug,
    currency: "EUR",
    categories: CATEGORY_DEFINITIONS.map((category) => ({
      key: category.key,
      sortOrder: category.sortOrder,
      translations: {
        fr: { name: category.fr },
        en: { name: category.en },
        zh: { name: category.zh }
      }
    })),
    items
  };
  await writeFile(args.output, `${JSON.stringify(document, null, 2)}\n`, "utf8");
  console.log(`wrote ${args.output}`);
  console.log(`items: ${items.length}`);
  console.log("note: English draft translations and inferred allergens require restaurant review before apply.");
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown conversion error";
  console.error(`menu markdown conversion failed: ${message}`);
  process.exitCode = 1;
});
