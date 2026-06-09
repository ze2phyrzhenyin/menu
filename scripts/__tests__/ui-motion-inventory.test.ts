import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildUiMotionInventory } from "../ui-motion-inventory";

const tempRoots: string[] = [];

function makeRoot() {
  const root = join(tmpdir(), `smart-menu-ui-motion-inventory-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  tempRoots.push(root);
  mkdirSync(join(root, "src/components/menu"), { recursive: true });
  mkdirSync(join(root, "src/app/[locale]/admin/menu"), { recursive: true });
  mkdirSync(join(root, "src/app/[locale]/staff/orders"), { recursive: true });
  mkdirSync(join(root, "src/app"), { recursive: true });
  writeFileSync(
    join(root, "src/components/menu/MenuItemCard.tsx"),
    '"use client";\nimport { useState } from "react";\nexport function MenuItemCard(){ const [open] = useState(false); return <div className="menu-card">{open}</div>; }\n'
  );
  writeFileSync(join(root, "src/app/[locale]/admin/menu/page.tsx"), 'export default function Page(){ return <div className="ops-page" />; }\n');
  writeFileSync(join(root, "src/app/[locale]/staff/orders/page.tsx"), 'export default function Page(){ return <div className="ops-page" />; }\n');
  writeFileSync(join(root, "src/app/globals.css"), ".menu-card { transition: transform 140ms ease; }\n");
  return root;
}

afterEach(() => {
  for (const root of tempRoots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("ui motion inventory", () => {
  it("classifies Smart Menu surfaces without treating admin menu pages as guest menu", () => {
    const root = makeRoot();
    const inventory = buildUiMotionInventory({ rootDir: root });

    expect(inventory.components.find((component) => component.path.includes("components/menu"))?.surface).toBe("guest-menu");
    expect(inventory.components.find((component) => component.path.includes("admin/menu"))?.surface).toBe("admin");
    expect(inventory.components.find((component) => component.path.includes("staff/orders"))?.surface).toBe("staff");
    expect(inventory.cssMotion).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: "src/app/globals.css", kind: "transition" })])
    );
  });
});
