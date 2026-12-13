// Rules for the Updates space that do not need a database: validation, dates, excerpts, links and ordering.
import { describe, expect, it } from 'vitest';
import type { Update } from '@/data/updates';
import {
  POST_BODY_MAX,
  POST_TITLE_MAX,
  buildFeed,
  describeSaveError,
  editorPosts,
  linkify,
  postDate,
  postExcerpt,
  postPath,
  publishedPosts,
  splitParagraphs,
  ukDate,
  validatePost,
  type SitePost,
} from './siteUpdates';

const post = (over: Partial<SitePost> & { id: string }): SitePost => ({
  title: `Post ${over.id}`,
  body: 'Body text.',
  published: true,
  published_at: '2026-12-01T10:00:00.000Z',
  created_at: '2026-12-01T09:00:00.000Z',
  updated_at: '2026-12-01T10:00:00.000Z',
  ...over,
});

describe('validatePost', () => {
  it('accepts a title and some text', () => {
    expect(validatePost({ title: 'New guidance', body: 'Details here.' })).toBeNull();
  });

  it('rejects a blank title or blank text, including spaces only', () => {
    expect(validatePost({ title: '   ', body: 'Details' })).toBe('Add a title.');
    expect(validatePost({ title: 'Title', body: ' \n ' })).toBe('Write the update before saving.');
  });

  it('enforces the same length limits as the database', () => {
    expect(validatePost({ title: 'a'.repeat(POST_TITLE_MAX), body: 'x' })).toBeNull();
    expect(validatePost({ title: 'a'.repeat(POST_TITLE_MAX + 1), body: 'x' })).toMatch(/160 characters/);
    expect(validatePost({ title: 'Title', body: 'a'.repeat(POST_BODY_MAX + 1) })).toMatch(/10,000 characters/);
  });
});

describe('dates', () => {
  it('uses the UK calendar day, including British Summer Time', () => {
    expect(ukDate('2026-12-13T23:30:00.000Z')).toBe('2026-12-13');
    // 23:30 UTC on 30 June is already 1 July in the UK.
    expect(ukDate('2026-06-30T23:30:00.000Z')).toBe('2026-07-01');
  });

  it('shows the day a post went live, or the day it was written while it is a draft', () => {
    expect(postDate({ published_at: '2026-12-05T08:00:00.000Z', created_at: '2026-12-01T08:00:00.000Z' })).toBe('2026-12-05');
    expect(postDate({ published_at: null, created_at: '2026-12-01T08:00:00.000Z' })).toBe('2026-12-01');
  });
});

describe('postExcerpt', () => {
  it('keeps short text as it is and tidies line breaks', () => {
    expect(postExcerpt('Line one.\n\nLine two.')).toBe('Line one. Line two.');
  });

  it('cuts long text at a word and adds an ellipsis', () => {
    const excerpt = postExcerpt('word '.repeat(100), 50);
    expect(excerpt.endsWith('…')).toBe(true);
    expect(excerpt.length).toBeLessThanOrEqual(51);
    expect(excerpt).not.toMatch(/wor…$/);
  });
});

describe('post text', () => {
  it('treats blank lines as paragraph breaks', () => {
    expect(splitParagraphs('One\nstill one\n\n\nTwo\n \nThree')).toEqual(['One\nstill one', 'Two', 'Three']);
  });

  it('finds web links and leaves sentence punctuation outside them', () => {
    expect(linkify('See https://www.cqc.org.uk/guidance. Thanks')).toEqual([
      { kind: 'text', value: 'See ' },
      { kind: 'link', value: 'https://www.cqc.org.uk/guidance' },
      { kind: 'text', value: '. Thanks' },
    ]);
  });

  it('never turns script or other non-web addresses into links', () => {
    const parts = linkify('javascript:alert(1) and <b>bold</b>');
    expect(parts.every((part) => part.kind === 'text')).toBe(true);
  });
});

describe('ordering', () => {
  const live = post({ id: 'live', published_at: '2026-12-02T10:00:00.000Z' });
  const older = post({ id: 'older', published_at: '2026-11-20T10:00:00.000Z' });
  const draft = post({ id: 'draft', published: false, published_at: null, created_at: '2026-12-10T10:00:00.000Z' });

  it('shows visitors live posts only, newest first', () => {
    expect(publishedPosts([older, draft, live]).map((p) => p.id)).toEqual(['live', 'older']);
  });

  it('shows editors their drafts first', () => {
    expect(editorPosts([older, live, draft]).map((p) => p.id)).toEqual(['draft', 'live', 'older']);
  });
});

describe('buildFeed', () => {
  const article: Update = { slug: 'winter', title: 'Winter article', date: '2026-11-27', excerpt: 'Article text.' };

  it('mixes articles and live posts, newest first, and leaves drafts out', () => {
    const feed = buildFeed(
      [article],
      [
        post({ id: 'new', published_at: '2026-12-05T10:00:00.000Z' }),
        post({ id: 'old', published_at: '2026-10-01T10:00:00.000Z' }),
        post({ id: 'draft', published: false, published_at: null }),
      ]
    );
    expect(feed.map((item) => item.key)).toEqual(['post-new', 'article-winter', 'post-old']);
  });

  it('links articles to their page and posts to their place on the Updates page', () => {
    const [first, second] = buildFeed([article], [post({ id: 'abc', published_at: '2026-12-05T10:00:00.000Z' })]);
    expect(first.to).toBe(postPath('abc'));
    expect(first.to).toBe('/updates#update-abc');
    expect(second.to).toBe('/resources/winter');
  });

  it('puts a post ahead of an article from the same day', () => {
    const feed = buildFeed([article], [post({ id: 'same', published_at: '2026-11-27T15:00:00.000Z' })]);
    expect(feed.map((item) => item.key)).toEqual(['post-same', 'article-winter']);
  });

  it('still works when there are no posts', () => {
    expect(buildFeed([article], []).map((item) => item.key)).toEqual(['article-winter']);
  });
});

describe('describeSaveError', () => {
  it('explains a permission refusal from the database', () => {
    expect(describeSaveError({ code: '42501', message: 'new row violates row-level security policy' })).toBe(
      'This account is not allowed to change updates.'
    );
  });

  it('falls back to the message, then to a general sentence', () => {
    expect(describeSaveError(new Error('Network down'))).toBe('Network down');
    expect(describeSaveError(null)).toBe('Something went wrong. Please try again.');
  });
});
