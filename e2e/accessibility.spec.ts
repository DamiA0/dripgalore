import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// axe checks each page against the WCAG 2.1 AA rules (contrast, labels, headings, ARIA...)
const PAGES = [
  { name: "home", path: "/" },
  { name: "shop", path: "/shop/men" },
  { name: "product", path: "/product/men-heavyweight-logo-hoodie" },
  { name: "empty basket", path: "/basket" },
  { name: "help centre", path: "/help" },
  { name: "size guide", path: "/help/size-guide" },
];

for (const { name, path } of PAGES) {
  test(`${name} page has no accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/^Loading/)).toHaveCount(0);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    // Readable summary in the test output if anything fails
    const summary = results.violations.map(
      (v) => `${v.impact}: ${v.id} - ${v.help} (${v.nodes.length} element(s): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")})`
    );
    expect(summary).toEqual([]);
  });
}
