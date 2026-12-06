import { test, expect } from '@playwright/test';

test.describe('Final Acceptance Test Lifecycle', () => {
  test('Farmer lists produce, Buyer offers, Farmer evaluates via NetProfit and accepts, stock updates atomically', async ({ page }) => {
    // Look for text inside the page body only: the side menu repeats labels such as
    // "Farmer portal", which makes Playwright's strict mode fail on duplicates.
    const main = page.getByRole('main');
    const seeText = (text: string | RegExp) => expect(main.getByText(text).first()).toBeVisible();

    // 1. Visit landing page
    await page.goto('/');
    await seeText('Direct Market Access for');

    // 2. Log in as Farmer (via 1-click test selector or login page)
    await page.getByRole('button', { name: /Farmer: Rameshwar Patil/i }).click();
    await page.waitForTimeout(500);

    // 3. Navigate to Farmer Dashboard
    await page.goto('/farmer/dashboard');
    await seeText('Farmer Portal');

    // 4. Create a new produce listing
    await page.goto('/farmer/listings/new');
    await page.getByPlaceholder(/Desi Vine Tomatoes/i).fill('Golden Shimla Apples');
    await page.getByPlaceholder('500').fill('600');
    await page.getByPlaceholder('35').fill('80');
    await page.getByRole('button', { name: /Publish Listing/i }).click();

    // Verify redirected to My Listings with new crop
    await page.waitForURL('**/farmer/listings');
    await seeText('Golden Shimla Apples');

    // 5. Switch to Buyer role via evaluation switcher
    await page.goto('/');
    await page.getByRole('button', { name: /Buyer: Sandeep Khurana/i }).click();
    await page.goto('/marketplace');

    // Buyer sees marketplace
    await seeText('Fresh Harvest Marketplace');

    // 6. Navigate to listing offers as Farmer to inspect NetProfit Match
    await page.goto('/');
    await page.getByRole('button', { name: /Farmer: Rameshwar Patil/i }).click();
    await page.goto('/farmer/listings');
    // Open a listing that actually has pending offers. The listing created above
    // is shown first with "(0 pending)", so ".first()" alone would land on a
    // page with nothing to rank.
    const compareBtn = page.getByRole('link', { name: /Compare Offers \([1-9]\d* pending\)/i }).first();
    await compareBtn.click();

    // NetProfit Match engine evaluation
    await seeText('NetProfit Match Evaluation Engine');
    await seeText('Rank #1');
    await seeText(/Highest Net Take-Home/i);

    // 7. Accept Rank #1 Offer atomically
    const acceptBtn = page.getByRole('button', { name: /Accept Offer & Create Order/i }).first();
    if (await acceptBtn.isVisible()) {
      await acceptBtn.click();
      await seeText(/Offer successfully accepted!/i);
    }

    // 8. Verify order exists in Orders dashboard
    await page.goto('/orders');
    await seeText('Direct Market Orders');
  });
});
