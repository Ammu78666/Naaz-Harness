import { expect,test } from '@playwright/test';

test.beforeEach(async({page})=>{
  await page.route('**/health',route=>route.fulfill({json:{ok:true,name:'naaz-harness',version:'0.2.0'}}));
  await page.route('**/api/settings',route=>route.fulfill({json:{rules:'',hasApiKey:false,modelMode:'cloud'}}));
});

test('loads the Naaz workspace and switches between Chat and Code modes',async({page})=>{
  await page.goto('/');
  await expect(page.getByRole('button',{name:/Project chat/})).toBeVisible();
  await expect(page.getByRole('heading',{name:/What are we working on/i})).toBeVisible();
  await expect(page.getByRole('button',{name:/Code/})).toBeVisible();
  await page.getByRole('button',{name:/Code mode/i}).click();
  await expect(page.getByPlaceholder(/Describe the website, app, software or ML project/i)).toBeVisible();
});

test('opens the live preview panel and renders an empty state',async({page})=>{
  await page.route('**/api/previews',route=>route.fulfill({json:[]}));
  await page.goto('/');
  await page.getByRole('button',{name:/Live preview/}).click();
  await expect(page.getByRole('heading',{name:/Live preview/i})).toBeVisible();
  await expect(page.getByText(/No active previews/i)).toBeVisible();
});
