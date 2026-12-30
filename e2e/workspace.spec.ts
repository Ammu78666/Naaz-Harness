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
  await page.getByRole('button',{name:/Code/}).click();
  await expect(page.getByPlaceholder(/Describe the website, app, software or ML project/i)).toBeVisible();
});

test('opens the live preview panel and renders an empty state',async({page})=>{
  await page.route('**/api/previews',route=>route.fulfill({json:[]}));
  await page.goto('/');
  await page.getByRole('button',{name:/Live preview/}).click();
  await expect(page.getByRole('heading',{name:/Live preview/i})).toBeVisible();
  await expect(page.getByText(/No active previews/i)).toBeVisible();
});

test('selects and stops a running project preview',async({page})=>{
  let active=[{previewId:'pv-ab12cd34',url:'http://127.0.0.1:5174',status:'running'}];
  await page.route('**/api/previews',route=>route.fulfill({json:active}));
  await page.route('**/api/previews/**',route=>{active=[];return route.fulfill({json:{stopped:true}});});
  await page.goto('/');
  await page.getByRole('button',{name:/Live preview/}).click();
  await expect(page.locator('iframe[title="Naaz project live preview"]')).toHaveAttribute('src','http://127.0.0.1:5174');
  await page.getByRole('button',{name:/pv-ab12cd34/}).click();
  await page.getByTitle('Stop preview').click();
  await expect(page.getByText(/No active previews/i)).toBeVisible();
});

test('saves and searches a durable memory record in the dashboard',async({page})=>{
  const record={id:'memory-1',content:'Naaz uses a local Docker project sandbox.',created_at:'2026-12-28T00:00:00.000Z'};
  await page.route('**/api/memory**',route=>{
    if(route.request().method()==='POST')return route.fulfill({json:{id:record.id,createdAt:record.created_at}});
    return route.fulfill({json:[record]});
  });
  await page.goto('/');
  await page.getByRole('button',{name:/Agent memory/}).click();
  await page.getByPlaceholder(/Example: This project uses pnpm workspaces/i).fill(record.content);
  await page.getByRole('button',{name:/Save memory/}).click();
  await expect(page.getByText(record.content)).toBeVisible();
  await page.getByPlaceholder(/Search saved memories/).fill('Docker sandbox');
  await page.getByRole('button',{name:/Search/}).click();
  await expect(page.getByText(record.content)).toBeVisible();
});

test('shows the running build version in the brand area',async({page})=>{
  await page.goto('/');
  await expect(page.locator('.brand-version')).toHaveText('WEB / DEV BUILD');
});
