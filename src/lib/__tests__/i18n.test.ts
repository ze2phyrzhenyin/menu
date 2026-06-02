import { describe, expect, it } from "vitest";
import { formatOpsDuration, localizedAllergenName, localizedTranslationName, opsT } from "@/i18n/ops";
import { normalizeLocale, pickTranslation, t } from "@/lib/i18n";

describe("i18n", () => {
  it("supports fr, en, zh", () => {
    expect(normalizeLocale("fr")).toBe("fr");
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("zh")).toBe("zh");
  });

  it("falls back to fr for unsupported locale", () => {
    expect(normalizeLocale("es")).toBe("fr");
  });

  it("picks matching translation", () => {
    expect(
      pickTranslation(
        [
          { locale: "fr", name: "Soupe" },
          { locale: "en", name: "Soup" }
        ],
        "en"
      )?.name
    ).toBe("Soup");
  });

  it("falls back when translation is missing", () => {
    expect(pickTranslation([{ locale: "fr", name: "Soupe" }], "zh")?.name).toBe("Soupe");
  });

  it("returns dictionary values", () => {
    expect(t("zh", "soldOut")).toBe("已售罄");
  });

  it("has required public flow keys in every locale", () => {
    for (const locale of ["fr", "en", "zh"]) {
      expect(t(locale, "payAtRestaurantNotice")).toBeTruthy();
      expect(t(locale, "tableSessionClosed")).toBeTruthy();
      expect(t(locale, "waitingForConfirmation")).toBeTruthy();
      expect(t(locale, "cartEmpty")).toBeTruthy();
      expect(t(locale, "close")).toBeTruthy();
      expect(t(locale, "submittingOrder")).toBeTruthy();
      expect(t(locale, "menuNotReady")).toBeTruthy();
      expect(t(locale, "menuItemUnavailable")).toBeTruthy();
      expect(t(locale, "invalidQuantity")).toBeTruthy();
      expect(t(locale, "summary")).toBeTruthy();
      expect(t(locale, "items")).toBeTruthy();
      expect(t(locale, "paymentStatusLabel")).toBeTruthy();
      expect(t(locale, "searchMenu")).toBeTruthy();
      expect(t(locale, "noSearchResults")).toBeTruthy();
    }
  });

  it("returns operations dictionary values", () => {
    expect(opsT("fr", "staffLogin")).toBe("Connexion serveur");
    expect(opsT("en", "kitchenBoardTitle")).toBe("Kitchen board");
    expect(opsT("zh", "adminLogin")).toBe("后台登录");
  });

  it("localizes operations names and durations", () => {
    const translations = [
      { locale: "fr", name: "Desserts" },
      { locale: "en", name: "Desserts" },
      { locale: "zh", name: "甜点" }
    ];
    const allergen = { nameFr: "Lait", nameEn: "Milk", nameZh: "牛奶" };

    expect(localizedTranslationName(translations, "zh", "Untitled")).toBe("甜点");
    expect(localizedTranslationName(translations, "es", "Untitled")).toBe("Desserts");
    expect(localizedAllergenName(allergen, "zh")).toBe("牛奶");
    expect(formatOpsDuration(65, "zh")).toBe("1小时5分钟");
    expect(formatOpsDuration(65, "en")).toBe("1h 5m");
  });
});
