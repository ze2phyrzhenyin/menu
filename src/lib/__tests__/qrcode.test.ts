import { describe, expect, it } from "vitest";
import { buildQRCodeDataUri, buildQRCodeSvg, tableQrPath } from "@/lib/qrcode";

describe("qrcode helpers", () => {
  it("builds table QR paths", () => {
    expect(tableQrPath("fr", "au-gascon", "T01")).toBe("/fr/r/au-gascon/t/T01");
  });

  it("builds scannable QR SVG and data URI without external services", async () => {
    const svg = await buildQRCodeSvg("/fr/r/au-gascon/t/T01");
    expect(svg).toContain("<svg");
    await expect(buildQRCodeDataUri("/fr/r/au-gascon/t/T01")).resolves.toMatch(/^data:image\/png;base64/);
  });
});
