export type RecommendationReadinessField = "avoid" | "avoidAllergens";
export type RecommendationReadinessRecordType = "dietary_tag" | "allergen" | "allergen_group";

export type RecommendationReadinessCatalogTerm = {
  key: string;
  type: RecommendationReadinessRecordType;
  field: RecommendationReadinessField;
  labelFr: string;
  labelEn: string;
  labelZh: string;
  descriptionFr: string;
  descriptionEn: string;
  descriptionZh: string;
  matchingExamples: string[];
  dietaryTags?: Array<{
    code: string;
    nameFr: string;
    nameEn: string;
    nameZh: string;
    kind: string;
  }>;
  allergens?: Array<{
    code: string;
    nameFr: string;
    nameEn: string;
    nameZh: string;
    isEuMajor: boolean;
  }>;
};

export const RECOMMENDATION_READINESS_CATALOG: RecommendationReadinessCatalogTerm[] = [
  {
    key: "avoid-pork",
    type: "dietary_tag",
    field: "avoid",
    labelFr: "Sans porc",
    labelEn: "No pork",
    labelZh: "不吃猪肉",
    descriptionFr: "Filtre les plats etiquetes porc.",
    descriptionEn: "Filters dishes tagged as pork.",
    descriptionZh: "过滤带有猪肉标签的菜品。",
    matchingExamples: ["pork", "porc", "猪肉"],
    dietaryTags: [{ code: "pork", nameFr: "Porc", nameEn: "Pork", nameZh: "猪肉", kind: "protein" }]
  },
  {
    key: "avoid-beef",
    type: "dietary_tag",
    field: "avoid",
    labelFr: "Sans boeuf",
    labelEn: "No beef",
    labelZh: "不吃牛肉",
    descriptionFr: "Filtre les plats etiquetes boeuf.",
    descriptionEn: "Filters dishes tagged as beef.",
    descriptionZh: "过滤带有牛肉标签的菜品。",
    matchingExamples: ["beef", "boeuf", "牛肉"],
    dietaryTags: [{ code: "beef", nameFr: "Boeuf", nameEn: "Beef", nameZh: "牛肉", kind: "protein" }]
  },
  {
    key: "avoid-chicken",
    type: "dietary_tag",
    field: "avoid",
    labelFr: "Sans poulet",
    labelEn: "No chicken",
    labelZh: "不吃鸡肉",
    descriptionFr: "Filtre les plats etiquetes poulet.",
    descriptionEn: "Filters dishes tagged as chicken.",
    descriptionZh: "过滤带有鸡肉标签的菜品。",
    matchingExamples: ["chicken", "poulet", "鸡肉"],
    dietaryTags: [{ code: "chicken", nameFr: "Poulet", nameEn: "Chicken", nameZh: "鸡肉", kind: "protein" }]
  },
  {
    key: "avoid-seafood",
    type: "dietary_tag",
    field: "avoid",
    labelFr: "Sans fruits de mer",
    labelEn: "No seafood",
    labelZh: "不吃海鲜",
    descriptionFr: "Filtre les plats etiquetes fruits de mer.",
    descriptionEn: "Filters dishes tagged as seafood.",
    descriptionZh: "过滤带有海鲜标签的菜品。",
    matchingExamples: ["seafood", "fruits de mer", "海鲜"],
    dietaryTags: [{ code: "seafood", nameFr: "Fruits de mer", nameEn: "Seafood", nameZh: "海鲜", kind: "protein" }]
  },
  {
    key: "avoid-alcohol",
    type: "dietary_tag",
    field: "avoid",
    labelFr: "Sans alcool",
    labelEn: "No alcohol",
    labelZh: "不含酒精",
    descriptionFr: "Filtre les plats ou boissons etiquetes alcool.",
    descriptionEn: "Filters dishes or drinks tagged as alcohol.",
    descriptionZh: "过滤带有酒精标签的菜品或饮品。",
    matchingExamples: ["alcohol", "alcool", "酒精"],
    dietaryTags: [{ code: "alcohol", nameFr: "Alcool", nameEn: "Alcohol", nameZh: "酒精", kind: "restriction" }]
  },
  {
    key: "avoid-spicy",
    type: "dietary_tag",
    field: "avoid",
    labelFr: "Sans epice",
    labelEn: "No spicy dishes",
    labelZh: "不吃辣",
    descriptionFr: "Filtre les plats etiquetes epices et limite aussi le niveau de piment.",
    descriptionEn: "Filters dishes tagged as spicy and also limits spice level.",
    descriptionZh: "过滤辣味标签，并同时限制辣度等级。",
    matchingExamples: ["spicy", "sans epice", "不要辣"],
    dietaryTags: [{ code: "spicy", nameFr: "Epice", nameEn: "Spicy", nameZh: "辣味", kind: "taste" }]
  },
  {
    key: "avoid-cilantro",
    type: "dietary_tag",
    field: "avoid",
    labelFr: "Sans coriandre",
    labelEn: "No cilantro",
    labelZh: "不吃香菜",
    descriptionFr: "Filtre les plats etiquetes coriandre.",
    descriptionEn: "Filters dishes tagged as cilantro or coriander.",
    descriptionZh: "过滤带有香菜标签的菜品。",
    matchingExamples: ["cilantro", "coriander", "coriandre", "coriandres", "香菜"],
    dietaryTags: [{ code: "cilantro", nameFr: "Coriandre", nameEn: "Cilantro / coriander", nameZh: "香菜", kind: "ingredient" }]
  },
  {
    key: "avoid-garlic",
    type: "dietary_tag",
    field: "avoid",
    labelFr: "Sans ail",
    labelEn: "No garlic",
    labelZh: "不吃大蒜",
    descriptionFr: "Filtre les plats etiquetes ail.",
    descriptionEn: "Filters dishes tagged as garlic.",
    descriptionZh: "过滤带有大蒜标签的菜品。",
    matchingExamples: ["garlic", "ail", "aioli", "ailloli", "大蒜", "蒜"],
    dietaryTags: [{ code: "garlic", nameFr: "Ail", nameEn: "Garlic", nameZh: "大蒜", kind: "ingredient" }]
  },
  {
    key: "avoid-onion",
    type: "dietary_tag",
    field: "avoid",
    labelFr: "Sans oignon",
    labelEn: "No onion",
    labelZh: "不吃洋葱",
    descriptionFr: "Filtre les plats etiquetes oignon.",
    descriptionEn: "Filters dishes tagged as onion.",
    descriptionZh: "过滤带有洋葱标签的菜品。",
    matchingExamples: ["onion", "onions", "oignon", "oignons", "洋葱"],
    dietaryTags: [{ code: "onion", nameFr: "Oignon", nameEn: "Onion", nameZh: "洋葱", kind: "ingredient" }]
  },
  {
    key: "avoid-shellfish",
    type: "allergen_group",
    field: "avoidAllergens",
    labelFr: "Sans crustaces et mollusques",
    labelEn: "No shellfish-style allergens",
    labelZh: "不吃甲壳类/贝类",
    descriptionFr: "Filtre les allergenes crustaces et mollusques pour les restrictions type shellfish.",
    descriptionEn: "Filters crustaceans and molluscs for shellfish-style restrictions.",
    descriptionZh: "将 shellfish-style 忌口映射到甲壳类和软体动物过敏原。",
    matchingExamples: [
      "shellfish",
      "crustaceans",
      "crustaces",
      "molluscs",
      "mollusques",
      "shrimp",
      "prawn",
      "crevette",
      "crevettes",
      "gambas",
      "crab",
      "crabe",
      "lobster",
      "homard",
      "mussels",
      "moules",
      "oyster",
      "huitre",
      "huitres",
      "escargot",
      "escargots",
      "甲壳类",
      "贝类"
    ],
    allergens: [
      { code: "crustaceans", nameFr: "Crustaces", nameEn: "Crustaceans", nameZh: "甲壳类", isEuMajor: true },
      { code: "molluscs", nameFr: "Mollusques", nameEn: "Molluscs", nameZh: "软体动物", isEuMajor: true }
    ]
  }
];
