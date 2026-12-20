import { expect, test, type Page } from "@playwright/test";

// On small screens the filters are in a slide-out panel behind a "Filters" button
async function openFiltersIfHidden(page: Page) {
  const toggle = page.getByRole("button", { name: /^Filters/ });
  if (await toggle.isVisible()) await toggle.click();
}

async function closeFiltersIfOpen(page: Page) {
  const show = page.getByRole("button", { name: /^Show \d+ results$/ });
  if (await show.isVisible()) await show.click();
}

test("browse, filter, add to basket and reach Stripe checkout", async ({ page }) => {
  // Stripe needs a secret key we don't have in CI, so fake the back end's reply and
  // Stripe's page. We still check exactly what the browser sends to /api/checkout.
  let checkoutBody: { items: Record<string, unknown>[] } | undefined;
  await page.route("**/api/checkout", async (route) => {
    checkoutBody = route.request().postDataJSON();
    await route.fulfill({ json: { url: "https://checkout.stripe.com/c/pay/cs_test_e2e" } });
  });
  await page.route("https://checkout.stripe.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Fake Stripe checkout</h1>" })
  );

  // 1. Browse men's clothing
  await page.goto("/shop/men");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".card-title a").first()).toBeVisible();

  // 2. Filter by size M: the filter should be saved in the web address
  await openFiltersIfHidden(page);
  const filters = page.getByRole("complementary", { name: "Filters" });
  await filters.getByRole("group", { name: "Size" }).getByText("M", { exact: true }).click();
  await expect(page).toHaveURL(/[?&]size=M(&|$)/);
  await closeFiltersIfOpen(page);

  // 3. Open the first product
  const firstCard = page.locator(".card-title a").first();
  const name = (await firstCard.textContent())!.trim();
  await firstCard.click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  // 4. Adding without a size shows an error; choosing a size fixes it
  const addButton = page.getByRole("button", { name: /^Add to basket/ });
  await addButton.click();
  await expect(page.getByRole("alert")).toHaveText("Please choose a size.");
  await page.getByRole("group", { name: /^Size/ }).getByText("M", { exact: true }).click();
  await addButton.click();
  await expect(page.getByRole("status").filter({ hasText: "Added to basket" })).toBeVisible();

  // 5. The basket shows the item with the chosen size
  await page.getByRole("link", { name: "View basket" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Basket (1 item)");
  await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  await expect(page.getByText(/Size M$/)).toBeVisible();

  // 6. Checkout clearly says it's a demo, then hands over to Stripe
  await page.getByRole("link", { name: "Checkout (demo)" }).click();
  await expect(page.getByText(/test mode/).first()).toBeVisible();
  await page.getByRole("button", { name: /with Stripe \(test\)$/ }).click();
  await expect(page).toHaveURL(/^https:\/\/checkout\.stripe\.com\//);

  // The browser only sends what was chosen, never prices: the Worker looks those up in D1
  expect(checkoutBody?.items).toHaveLength(1);
  expect(checkoutBody?.items[0]).toMatchObject({ size: "M", qty: 1 });
  expect(Object.keys(checkoutBody!.items[0]).sort()).toEqual(["colour", "productId", "qty", "size"]);
});

test("the basket is remembered after a page reload", async ({ page }) => {
  await page.goto("/product/men-heavyweight-logo-hoodie");
  await page.getByRole("group", { name: /^Size/ }).getByText("L", { exact: true }).click();
  await page.getByRole("button", { name: /^Add to basket/ }).click();
  await page.goto("/basket");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Basket (1 item)");
});

test("the admin API refuses requests without a valid sign-in", async ({ request }) => {
  // 401 when Clerk is configured (local .dev.vars), 503 when it isn't (CI has no secrets)
  const attempts: Record<string, string>[] = [{}, { Authorization: "Bearer not-a-real-token" }];
  for (const headers of attempts) {
    const res = await request.get("/api/admin/products", { headers });
    expect([401, 503]).toContain(res.status());
    expect(await res.json()).not.toHaveProperty("products");
  }
});

test("order history is only given to a signed-in customer", async ({ request }) => {
  const attempts: Record<string, string>[] = [{}, { Authorization: "Bearer not-a-real-token" }];
  for (const headers of attempts) {
    const res = await request.get("/api/account/orders", { headers });
    expect([401, 503]).toContain(res.status());
    expect(await res.json()).not.toHaveProperty("orders");
  }
});

test("the account icon leads to sign in, with a separate admin login", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Account" }).click();
  // Signed out, /account sends you to the sign-in page
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sign in", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Admin login" }).click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("the profile page is only shown to signed-in customers", async ({ page }) => {
  await page.goto("/account/profile");
  // Signed out: sent to sign in, and brought back to the profile afterwards
  await expect(page).toHaveURL(/\/sign-in\?next=profile$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sign in", exact: true })).toBeVisible();
});

test("the sign-up form needs every detail before it contacts Clerk", async ({ page }) => {
  await page.goto("/sign-up");
  const form = page.getByRole("form", { name: "Create an account" });
  await form.getByRole("button", { name: "Continue" }).click();

  // Nothing filled in: a message for every field, and we stay on the form
  await expect(form.getByText("Enter your first name.")).toBeVisible();
  await expect(form.getByText("Enter your surname.")).toBeVisible();
  await expect(form.getByText("Enter your email address.")).toBeVisible();
  await expect(form.getByText("Enter your phone number.")).toBeVisible();
  await expect(form.getByText("Enter a password.")).toBeVisible();
  await expect(form.getByLabel("First name")).toBeFocused();

  // Filled in, but the phone number, email and password aren't valid
  await form.getByLabel("First name").fill("Sam");
  await form.getByLabel("Surname").fill("Smith");
  await form.getByLabel("Email address").fill("sam@example");
  await form.getByLabel(/^Phone number/).fill("12345");
  await form.getByLabel(/^Password/).fill("short");
  await form.getByRole("button", { name: "Continue" }).click();
  await expect(form.getByText("Enter your first name.")).toHaveCount(0);
  await expect(form.getByText(/valid email address/)).toBeVisible();
  await expect(form.getByText(/valid phone number/)).toBeVisible();
  await expect(form.getByText(/at least 8 characters\./)).toBeVisible();
  await expect(form.getByLabel("Email address")).toBeFocused();
  await expect(page.getByRole("heading", { name: "Check your email" })).toHaveCount(0);
});

test("finishing an account is only for signed-in customers", async ({ page }) => {
  await page.goto("/account/complete?next=checkout");
  await expect(page).toHaveURL(/\/sign-in\?next=checkout$/);
});

test("sign in and create an account are separate pages that link to each other", async ({ page }) => {
  // Starting from checkout, both pages remember to send you back there afterwards
  await page.goto("/sign-in?next=checkout");
  await expect(page).toHaveTitle(/^Sign in \|/);
  await page.getByRole("link", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/\/sign-up\?next=checkout/);
  await expect(page.getByRole("heading", { level: 1, name: "Create an account", exact: true })).toBeVisible();
  await expect(page).toHaveTitle(/^Create an account \|/);
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=checkout/);
});

test("every page says it's a demo store", async ({ page }) => {
  for (const path of ["/", "/shop/women", "/product/men-heavyweight-logo-hoodie", "/basket", "/help"]) {
    await page.goto(path);
    await expect(page.getByRole("note")).toContainText("Demo store");
  }
});
