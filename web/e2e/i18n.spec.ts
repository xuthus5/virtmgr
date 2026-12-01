import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("defaults to English and persists the Chinese selection", async ({ page }) => {
  await page.goto("/login");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Log in to VirtMgr", exact: true })).toBeVisible();
  await expect(page.getByLabel("Username")).toHaveValue("admin");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();

  await page.getByTestId("language-switcher").click();

  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("heading", { name: "登录 VirtMgr", exact: true })).toBeVisible();
  await expect(page.getByLabel("用户名")).toHaveValue("admin");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.getByRole("heading", { name: "登录 VirtMgr", exact: true })).toBeVisible();
});
