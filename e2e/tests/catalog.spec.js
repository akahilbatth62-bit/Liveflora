const { test, expect } = require('../fixtures/test');

test.describe('Browsing the catalog', () => {
  test('filter by category shows only that category', async ({ catalogPage, page }) => {
    await catalogPage.open();
    await catalogPage.filterByCategory('Succulents');

    await expect(page).toHaveURL(/category=succulents/);
    await expect(catalogPage.resultCount).toHaveText('6 products');
    for (const card of await catalogPage.cards.all()) {
      await expect(card).toContainText('Succulents');
    }
  });

  test('search finds a product and an unknown term shows the empty state', async ({ catalogPage }) => {
    await catalogPage.open();
    await catalogPage.search('monstera');
    await expect(catalogPage.productNames).toHaveText(['Monstera Deliciosa']);

    await catalogPage.search('cactusaurus');
    await expect(catalogPage.noResults).toBeVisible();
  });

  test('sorting by price low-to-high orders the results', async ({ catalogPage }) => {
    await catalogPage.open('?category=pots');
    await catalogPage.sortBy('Price: low to high');
    await expect(catalogPage.productNames.first()).toHaveText('Terracotta Pot 15cm');

    const prices = await catalogPage.visiblePrices();
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  test('care level + in-stock filters combine (expert plants that are in stock)', async ({ catalogPage }) => {
    await catalogPage.open();
    await catalogPage.careSelect.selectOption({ label: 'Expert' });
    await expect(catalogPage.productNames).toContainText(['Fiddle Leaf Fig']);

    await catalogPage.inStockCheckbox.click(); // controlled by the URL, so click + assert instead of check()
    await expect(catalogPage.inStockCheckbox).toBeChecked();
    await expect(catalogPage.productNames).not.toContainText(['Fiddle Leaf Fig']);
    await expect(catalogPage.productNames).toContainText(['Calathea Orbifolia']);
  });

  test('product page shows care info and live stock status', async ({ catalogPage, productPage }) => {
    await catalogPage.open('?search=snake');
    await catalogPage.openProduct('Snake Plant');

    await expect(productPage.title).toHaveText('Snake Plant');
    await expect(productPage.careInfo).toContainText('Sunlight');
    await expect(productPage.careInfo).toContainText('Watering');
    await expect(productPage.careInfo).toContainText('Easy');
    await expect(productPage.stockStatus).toHaveText('In stock');

    await productPage.open('fiddle-leaf-fig');
    await expect(productPage.stockStatus).toHaveText('Out of stock');
    await expect(productPage.addToCartButton).toBeDisabled();
  });
});
