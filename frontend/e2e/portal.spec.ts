import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, email: string) {
  await page.goto('/');
  await page.getByLabel('Work email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('DemoPass123!');
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function fitsScreen(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test('an employee saves, resumes and submits a private check-in', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const employee = 'drew.carter@northstar.demo';
  await login(page, employee);
  await page.getByRole('link', { name: /^(Start|Resume saved)/ }).click();
  await expect(page.getByRole('link', { name: 'Overview', exact: true })).toHaveCount(0);
  const connection = page.getByRole('radio', { name: /connected.* 8 out/ });
  await connection.check();
  await fitsScreen(page);
  const submit = page.getByRole('button', { name: 'Submit check-in' });
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Answer all three');

  const save = page.getByRole('button', { name: /Save draft/ });
  await page.route('**/assessments/draft', (route) => route.abort(), { times: 1 });
  await save.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(connection).toBeChecked();
  await save.click();
  const resume = page.getByRole('link', { name: 'Resume saved check-in' });
  await expect(resume).toBeVisible();
  await page.reload();
  await resume.click();
  await expect(connection).toBeChecked();
  await page.getByRole('radio', { name: /supported.* 6 out/ }).check();
  await save.click();
  await expect(resume).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await login(page, employee);
  await resume.click();
  await expect(connection).toBeChecked();
  await expect(page.getByRole('radio', { name: /supported.* 6 out/ })).toBeChecked();
  const workload = page.getByRole('radio', { name: /workload.* 10 out/ });
  await workload.press('Space');
  await expect(workload).toBeChecked();
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Check-in submitted' })).toBeVisible();
  await expect(page.getByText('80.0/100', { exact: true })).toBeVisible();
  await expect(page.getByRole('article').getByRole('strong')).toHaveText(['8/10', '6/10', '10/10']);
  await fitsScreen(page);
  await page.getByRole('link', { name: /Back to overview/ }).click();
  await page.getByRole('link', { name: /View your answers/ }).click();
  await expect(page.getByText('80.0/100', { exact: true })).toBeVisible();
});

test('HR can switch between reportable, suppressed and empty teams', async ({ page }) => {
  await login(page, 'hr.admin@northstar.demo');
  const filter = page.getByLabel('Team filter');
  await expect(filter).toBeVisible();
  await expect(page.getByText('Operations', { exact: true })).toHaveCount(0);
  await filter.selectOption({ label: 'Engineering' });
  await expect(page.getByText('64.7/100')).toBeVisible();
  await expect(page.getByText('83.3%')).toBeVisible();
  await filter.selectOption({ label: 'Product' });
  await expect(page.getByText('Insufficient responses', { exact: true })).toBeVisible();
  await expect(page.getByText('64.7/100')).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: 812 });
  await filter.selectOption({ label: 'People' });
  await expect(page.getByText('0 of 2 eligible employees')).toBeVisible();
  await filter.selectOption({ label: 'New Ventures' });
  await expect(page.getByText('No eligible employees', { exact: true })).toBeVisible();
  await expect(page.getByText('Insufficient responses', { exact: true })).toBeVisible();
  await fitsScreen(page);
});

test('concurrent submissions commit the same draft only once in PostgreSQL', async ({ request }) => {
  const api = 'http://localhost:8000/api/v1';
  const loginResponse = await request.post(`${api}/auth/login`, {
    data: { email: 'finley.brooks@cedar.demo', password: 'DemoPass123!' },
  });
  expect(loginResponse.ok()).toBeTruthy();
  const headers = { Authorization: `Bearer ${(await loginResponse.json()).access_token}` };
  const draftUrl = `${api}/assessments/draft`;
  const previous = await (await request.get(draftUrl, { headers })).json();
  const answers = ['connection', 'support', 'workload'].map((question_key) => ({ question_key, score: 5 }));
  const save = await request.put(draftUrl, { headers, data: { draft_id: previous?.id, answers } });
  expect(save.ok()).toBeTruthy();
  const draft = await save.json();
  const submit = () =>
    request.post(`${api}/assessments/${draft.id}/submit`, {
      headers: { ...headers, 'X-Draft-Updated-At': draft.updated_at },
    });
  const results = await Promise.all([submit(), submit()]);
  expect(results.map((r) => r.status()).sort()).toEqual([200, 409]);
  const result = await request.get(`${api}/assessments/${draft.id}`, { headers });
  expect((await result.json()).overall_score).toBe(50);
});
