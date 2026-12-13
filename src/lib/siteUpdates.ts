// Posts for the Updates space, kept in Supabase (tables: updates, update_editors).
// Who may write is enforced by the database with row level security (see docs/updates-space.sql).
// The site only decides whether to show the editing controls.
import { supabase } from '@/lib/supabase';
import { articlePath, type Update } from '@/data/updates';

export interface SitePost {
  id: string;
  title: string;
  body: string;
  published: boolean;
  /** ISO timestamp, null while the post is a draft */
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export type PostInput = { title: string; body: string; published: boolean };

/** One card in the home "Latest Updates" section or the Resources list. */
export interface FeedItem {
  key: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  excerpt: string;
  /** Where "Read more" goes */
  to: string;
  thumbnail?: Update['thumbnail'];
}

export const POST_TITLE_MAX = 160;
export const POST_BODY_MAX = 10000;
export const UPDATES_PATH = '/updates';

const COLUMNS = 'id,title,body,published,published_at,created_at,updated_at';

/** Returns a message to show the editor, or null when the post can be saved. */
export function validatePost({ title, body }: Pick<PostInput, 'title' | 'body'>): string | null {
  const cleanTitle = title.trim();
  const cleanBody = body.trim();
  if (!cleanTitle) return 'Add a title.';
  if (cleanTitle.length > POST_TITLE_MAX) return `Keep the title to ${POST_TITLE_MAX} characters or fewer.`;
  if (!cleanBody) return 'Write the update before saving.';
  if (cleanBody.length > POST_BODY_MAX) return `Keep the update to ${POST_BODY_MAX.toLocaleString('en-GB')} characters or fewer.`;
  return null;
}

/** Calendar date in the UK for a timestamp, as YYYY-MM-DD. */
export function ukDate(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(iso));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** The date shown on a post: when it went live, or when it was written if it is still a draft. */
export const postDate = (post: Pick<SitePost, 'published_at' | 'created_at'>) =>
  ukDate(post.published_at ?? post.created_at);

/** First lines of a post for a card, cut at a word. */
export function postExcerpt(body: string, max = 180): string {
  const text = body.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:!?-]+$/, '')}…`;
}

/** Blank lines separate paragraphs. */
export const splitParagraphs = (body: string) =>
  body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export type TextPart = { kind: 'text' | 'link'; value: string };

/** Splits text into plain parts and web links so links can be made clickable without using raw HTML. */
export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  const pattern = /https?:\/\/[^\s<>"']+/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    // Punctuation that ends a sentence is not part of the address.
    const url = match[0].replace(/[.,;:!?)\]]+$/, '');
    if (start > last) parts.push({ kind: 'text', value: text.slice(last, start) });
    parts.push({ kind: 'link', value: url });
    last = start + url.length;
  }
  if (last < text.length) parts.push({ kind: 'text', value: text.slice(last) });
  return parts;
}

export const postAnchor = (id: string) => `update-${id}`;
export const postPath = (id: string) => `${UPDATES_PATH}#${postAnchor(id)}`;

const newestFirst = (a: SitePost, b: SitePost) =>
  (b.published_at ?? b.created_at).localeCompare(a.published_at ?? a.created_at);

/** Posts visitors can see, newest first. */
export const publishedPosts = (posts: SitePost[]) => posts.filter((p) => p.published).sort(newestFirst);

/** Everything an editor can see: drafts on top, then live posts, newest first. */
export const editorPosts = (posts: SitePost[]) => [
  ...posts.filter((p) => !p.published).sort(newestFirst),
  ...publishedPosts(posts),
];

export const articleFeedItem = (update: Update): FeedItem => ({
  key: `article-${update.slug}`,
  title: update.title,
  date: update.date,
  excerpt: update.excerpt,
  to: articlePath(update.slug),
  thumbnail: update.thumbnail,
});

export const postFeedItem = (post: SitePost): FeedItem => ({
  key: `post-${post.id}`,
  title: post.title,
  date: postDate(post),
  excerpt: postExcerpt(post.body),
  to: postPath(post.id),
});

/** Articles and published posts together, newest first. A post beats an article from the same day. */
export function buildFeed(articles: Update[], posts: SitePost[]): FeedItem[] {
  const fromPosts = publishedPosts(posts).map(postFeedItem);
  const fromArticles = articles.map(articleFeedItem);
  return [...fromPosts, ...fromArticles]
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.date.localeCompare(a.item.date) || a.index - b.index)
    .map(({ item }) => item);
}

/** Turns a Supabase error into a sentence the editor can act on. */
export function describeSaveError(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  if (code === '42501') return 'This account is not allowed to change updates.';
  if (code === '23514') return 'The title or text is too long or empty.';
  const message = (error as { message?: string } | null)?.message;
  return message || 'Something went wrong. Please try again.';
}

const NOT_ALLOWED = { code: '42501', message: 'This account is not allowed to change updates.' };

function client() {
  if (!supabase) throw new Error('The site is not connected to its database.');
  return supabase;
}

/** Every post the current visitor may see. The database leaves drafts out unless the visitor is an editor. */
export async function fetchPosts(): Promise<SitePost[]> {
  const { data, error } = await client().from('updates').select(COLUMNS).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as SitePost[];
}

export async function fetchIsEditor(userId: string): Promise<boolean> {
  const { data, error } = await client().from('update_editors').select('user_id').eq('user_id', userId).limit(1);
  if (error) throw error;
  return Boolean(data?.length);
}

const clean = ({ title, body, published }: PostInput) => ({ title: title.trim(), body: body.trim(), published });

export async function createPost(input: PostInput): Promise<SitePost> {
  const { data, error } = await client().from('updates').insert([clean(input)]).select(COLUMNS);
  if (error) throw error;
  if (!data?.length) throw NOT_ALLOWED;
  return data[0] as SitePost;
}

export async function updatePost(id: string, input: PostInput): Promise<SitePost> {
  const { data, error } = await client().from('updates').update(clean(input)).eq('id', id).select(COLUMNS);
  if (error) throw error;
  // The database quietly skips rows the account may not change, so an empty answer means "not allowed".
  if (!data?.length) throw NOT_ALLOWED;
  return data[0] as SitePost;
}

export async function deletePost(id: string): Promise<void> {
  const { data, error } = await client().from('updates').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw NOT_ALLOWED;
}
