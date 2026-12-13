// The Updates space: visitors read, only approved accounts post, edit and delete.
import { expect, test, type Page } from '@playwright/test';
import { BackendMock, makeUpdate, makeUser, seedSession } from './support/backend-mock';
import { errorToasts, toast } from './support/pages';

const owner = makeUser('owner@coach4improvement.co.uk', { name: 'Naison' });
const customer = makeUser('jane@carehome.co.uk', { name: 'Jane' });

const live = makeUpdate('live', {
  title: 'New CQC guidance published',
  body: 'First paragraph.\n\nRead it at https://www.cqc.org.uk/guidance. It applies from January.',
  published_at: '2026-12-05T10:00:00.000Z',
});
const older = makeUpdate('older', { title: 'Autumn newsletter', published_at: '2026-10-01T10:00:00.000Z' });
const draft = makeUpdate('draft', { title: 'Unfinished thoughts', published: false });

const editorPanel = (page: Page) => page.getByRole('region', { name: 'Post an update' });
const postNamed = (page: Page, title: string) => page.locator('article.c4i-post').filter({ hasText: title });
/** By id, because a post being edited shows a form instead of its title. */
const postById = (page: Page, id: string) => page.locator(`#update-${id}`);
const navLink = (page: Page) => page.getByRole('banner').getByRole('link', { name: 'Updates', exact: true });

async function openUpdates(page: Page) {
  await page.goto('/updates');
  await expect(page.getByRole('heading', { level: 1, name: 'Latest Updates' })).toBeVisible();
}

test.describe('Visitors', () => {
  test('see published updates, newest first, and never drafts', async ({ page }) => {
    await new BackendMock({ updates: [older, draft, live] }).install(page);
    await openUpdates(page);

    const titles = page.locator('article.c4i-post h2');
    await expect(titles).toHaveText(['New CQC guidance published', 'Autumn newsletter']);
    await expect(page.getByText('Unfinished thoughts')).toHaveCount(0);
    await expect(postNamed(page, 'New CQC guidance published').locator('time')).toHaveText('5 December 2026');
  });

  test('get clickable web links and no editing tools', async ({ page }) => {
    await new BackendMock({ updates: [live] }).install(page);
    await openUpdates(page);

    const link = page.getByRole('link', { name: 'https://www.cqc.org.uk/guidance' });
    await expect(link).toHaveAttribute('href', 'https://www.cqc.org.uk/guidance');
    await expect(link).toHaveAttribute('rel', /noopener/);
    await expect(editorPanel(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);
  });

  test('see a friendly message when nothing has been posted', async ({ page }) => {
    await new BackendMock().install(page);
    await openUpdates(page);
    await expect(page.getByText('No updates yet. Please check back soon.')).toBeVisible();
  });

  test('find the newest post on the home page with a link to all updates', async ({ page }) => {
    await new BackendMock({ updates: [live] }).install(page);
    await page.goto('/');

    const section = page.getByRole('region', { name: 'Latest Updates' });
    await expect(section.getByRole('heading', { name: 'New CQC guidance published' })).toBeVisible();
    await expect(navLink(page)).toBeVisible();

    await section.getByRole('link', { name: 'View all updates' }).click();
    await expect(page).toHaveURL(/\/updates$/);
    await expect(postNamed(page, 'New CQC guidance published')).toBeVisible();
  });

  test('do not see an Updates link in the menu before the first post goes live', async ({ page }) => {
    await new BackendMock({ updates: [draft] }).install(page);
    await page.goto('/');

    await expect(page.getByRole('region', { name: 'Latest Updates' })).toBeVisible();
    await expect(navLink(page)).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'View all updates' })).toHaveCount(0);
  });
});

test.describe('Signed-in customers who are not on the approved list', () => {
  test('cannot see drafts or any editing tools', async ({ page }) => {
    const backend = await new BackendMock({ updates: [live, draft], updateEditors: [owner.id] }).install(page);
    await seedSession(page, customer);
    await openUpdates(page);

    await expect(page.getByRole('banner').getByText('Welcome, Jane')).toBeVisible();
    await expect(postNamed(page, 'New CQC guidance published')).toBeVisible();
    await expect(page.getByText('Unfinished thoughts')).toHaveCount(0);
    await expect(editorPanel(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
    expect(backend.updateWrites).toHaveLength(0);
  });
});

test.describe('The approved account', () => {
  async function openAsOwner(page: Page, updates = [live, draft]) {
    const backend = await new BackendMock({ updates, updateEditors: [owner.id] }).install(page);
    await seedSession(page, owner);
    await openUpdates(page);
    await expect(editorPanel(page)).toBeVisible();
    return backend;
  }

  test('sees the Updates link in the menu even before anything is published', async ({ page }) => {
    await new BackendMock({ updateEditors: [owner.id] }).install(page);
    await seedSession(page, owner);
    await page.goto('/');
    await expect(navLink(page)).toBeVisible();
  });

  test('posts an update that appears at the top straight away', async ({ page }) => {
    const backend = await openAsOwner(page, [live]);

    await editorPanel(page).getByLabel('Title').fill('  Inspection dates for spring  ');
    await editorPanel(page).getByLabel('Update', { exact: true }).fill('Bookings open on Monday.');
    await editorPanel(page).getByRole('button', { name: 'Post update' }).click();

    await expect(toast(page, 'Update posted')).toBeVisible();
    await expect(page.locator('article.c4i-post h2').first()).toHaveText('Inspection dates for spring');
    await expect(editorPanel(page).getByLabel('Title')).toHaveValue('');
    expect(backend.updateWrites).toEqual([
      {
        method: 'POST',
        userId: owner.id,
        allowed: true,
        body: [{ title: 'Inspection dates for spring', body: 'Bookings open on Monday.', published: true }],
      },
    ]);
  });

  test('is told what is missing instead of posting an empty update', async ({ page }) => {
    const backend = await openAsOwner(page, []);

    await editorPanel(page).getByRole('button', { name: 'Post update' }).click();
    await expect(toast(page, 'Add a title.')).toBeVisible();

    await editorPanel(page).getByLabel('Title').fill('Only a title');
    await editorPanel(page).getByRole('button', { name: 'Post update' }).click();
    await expect(toast(page, 'Write the update before saving.')).toBeVisible();
    expect(backend.updateWrites).toHaveLength(0);
  });

  test('can keep a draft private, then publish it', async ({ page }) => {
    const backend = await openAsOwner(page, []);

    await editorPanel(page).getByLabel('Title').fill('Work in progress');
    await editorPanel(page).getByLabel('Update', { exact: true }).fill('Not ready yet.');
    await editorPanel(page).getByLabel('Show on the website now').uncheck();
    await editorPanel(page).getByRole('button', { name: 'Save draft' }).click();

    await expect(toast(page, 'Saved as a draft')).toBeVisible();
    const saved = postById(page, 'new-1');
    await expect(saved.getByRole('heading', { name: 'Work in progress' })).toBeVisible();
    await expect(saved.getByText('Draft: only you can see this')).toBeVisible();
    expect(backend.updates[0]).toMatchObject({ published: false, published_at: null });

    await saved.getByRole('button', { name: 'Edit' }).click();
    await saved.getByLabel('Show on the website').check();
    await saved.getByRole('button', { name: 'Save changes' }).click();

    await expect(toast(page, 'Update saved')).toBeVisible();
    await expect(saved.getByText('Draft: only you can see this')).toHaveCount(0);
    expect(backend.updates[0].published).toBe(true);
    expect(backend.updates[0].published_at).not.toBeNull();
  });

  test('edits the title and text of an existing update', async ({ page }) => {
    const backend = await openAsOwner(page, [live]);
    const post = postById(page, 'live');

    await post.getByRole('button', { name: 'Edit' }).click();
    // The form opens with what is already published.
    await expect(post.getByLabel('Title')).toHaveValue('New CQC guidance published');
    await expect(post.getByLabel('Update', { exact: true })).toHaveValue(live.body);
    await post.getByLabel('Title').fill('CQC guidance: corrected');
    await post.getByLabel('Update', { exact: true }).fill('Corrected text.');
    await post.getByRole('button', { name: 'Save changes' }).click();

    await expect(toast(page, 'Update saved')).toBeVisible();
    await expect(page.locator('article.c4i-post h2')).toHaveText(['CQC guidance: corrected']);
    await expect(page.getByText('Corrected text.')).toBeVisible();
    expect(backend.updates[0]).toMatchObject({ id: 'live', title: 'CQC guidance: corrected', body: 'Corrected text.' });
  });

  test('can cancel an edit without changing anything', async ({ page }) => {
    const backend = await openAsOwner(page, [live]);
    const post = postById(page, 'live');

    await post.getByRole('button', { name: 'Edit' }).click();
    await post.getByLabel('Title').fill('Changed my mind');
    await post.getByRole('button', { name: 'Cancel' }).click();

    await expect(post.getByRole('heading', { name: 'New CQC guidance published' })).toBeVisible();
    expect(backend.updateWrites).toHaveLength(0);
  });

  test('has to confirm before an update is deleted', async ({ page }) => {
    const backend = await openAsOwner(page, [live, older]);
    const post = postNamed(page, 'Autumn newsletter');

    await post.getByRole('button', { name: 'Delete' }).click();
    await post.getByRole('button', { name: 'Keep it' }).click();
    expect(backend.updates).toHaveLength(2);

    await post.getByRole('button', { name: 'Delete' }).click();
    await post.getByRole('button', { name: 'Yes, delete' }).click();

    await expect(toast(page, 'Update deleted')).toBeVisible();
    await expect(page.locator('article.c4i-post h2')).toHaveText(['New CQC guidance published']);
    expect(backend.updates.map((row) => row.id)).toEqual(['live']);
  });

  test('loses the editing tools after signing out', async ({ page }) => {
    await openAsOwner(page, [live, draft]);
    await expect(postNamed(page, 'Unfinished thoughts')).toBeVisible();

    await page.getByRole('banner').getByRole('button', { name: 'Sign Out' }).click();

    await expect(editorPanel(page)).toHaveCount(0);
    await expect(page.getByText('Unfinished thoughts')).toHaveCount(0);
    await expect(postNamed(page, 'New CQC guidance published')).toBeVisible();
  });
});

test.describe('If the database refuses a change', () => {
  test('the site says the account is not allowed and nothing is saved', async ({ page }) => {
    // The site believes this account is an editor, but the database (the real gatekeeper) does not.
    const backend = new BackendMock({ updates: [live], updateEditors: [] });
    await backend.install(page);
    await page.route('**/rest/v1/update_editors**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify([{ user_id: customer.id }]),
      })
    );
    await seedSession(page, customer);
    await openUpdates(page);

    await editorPanel(page).getByLabel('Title').fill('Sneaky post');
    await editorPanel(page).getByLabel('Update', { exact: true }).fill('Should never be saved.');
    await editorPanel(page).getByRole('button', { name: 'Post update' }).click();

    await expect(errorToasts(page).filter({ hasText: 'This account is not allowed to change updates.' })).toBeVisible();
    expect(backend.updates.map((row) => row.id)).toEqual(['live']);
    expect(backend.updateWrites[0]).toMatchObject({ method: 'POST', allowed: false });
  });
});
