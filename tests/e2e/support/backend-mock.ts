/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Page, Request, Route } from '@playwright/test';

/** Must match VITE_SUPABASE_URL in playwright.config.ts. */
export const SUPABASE_URL = 'http://127.0.0.1:54321';
/** supabase-js stores the session under sb-<first part of hostname>-auth-token. */
export const SESSION_STORAGE_KEY = 'sb-127-auth-token';
export const FORMSPREE_BOOKING_URL = 'https://formspree.io/f/mojvkzad';

export type FakeUser = {
  id: string;
  aud: 'authenticated';
  role: 'authenticated';
  email: string;
  email_confirmed_at: string | null;
  user_metadata: { display_name?: string };
  app_metadata: { provider: 'email'; providers: string[] };
  created_at: string;
};

export type BookingRow = { id?: number; date: string; time_slot: string | null; [key: string]: unknown };

/** A row of the updates table (the Updates space). */
export type UpdateRow = {
  id: string;
  title: string;
  body: string;
  published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export function makeUpdate(id: string, over: Partial<UpdateRow> = {}): UpdateRow {
  const published = over.published ?? true;
  return {
    id,
    title: `Update ${id}`,
    body: `Text of update ${id}.`,
    published,
    published_at: published ? '2026-12-01T10:00:00.000Z' : null,
    created_at: '2026-12-01T09:00:00.000Z',
    updated_at: '2026-12-01T10:00:00.000Z',
    ...over,
  };
}

export function makeUser(email: string, { confirmed = true, name = 'Jane Doe' } = {}): FakeUser {
  return {
    id: `user-${email.split('@')[0]}`,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    email_confirmed_at: confirmed ? '2026-11-01T10:00:00.000Z' : null,
    user_metadata: { display_name: name },
    app_metadata: { provider: 'email', providers: ['email'] },
    created_at: '2026-11-01T10:00:00.000Z',
  };
}

const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Unsigned JWT shaped like a Supabase access token. The mock never checks signatures. */
function fakeAccessToken(user: FakeUser, expiresAt: number) {
  return [
    b64url({ alg: 'HS256', typ: 'JWT' }),
    b64url({ sub: user.id, email: user.email, role: 'authenticated', aud: 'authenticated', exp: expiresAt }),
    'signature',
  ].join('.');
}

export function makeSession(user: FakeUser, nowMs = Date.now()) {
  const expiresAt = Math.floor(nowMs / 1000) + 3600;
  return {
    access_token: fakeAccessToken(user, expiresAt),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    refresh_token: 'fake-refresh-token',
    user,
  };
}

/** Starts the page already signed in, as if the user had logged in earlier. */
export async function seedSession(page: Page, user: FakeUser, nowMs = Date.now()) {
  const session = makeSession(user, nowMs);
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [SESSION_STORAGE_KEY, JSON.stringify(session)] as const
  );
}

type MockOptions = {
  /** Mirrors the Supabase "Confirm email" setting. */
  requireEmailConfirmation?: boolean;
  /** Rows already in the bookings table. */
  bookings?: BookingRow[];
  /** Pretend another client grabs the slot between page load and submit. */
  slotTakenOnSubmit?: boolean;
  /** Slow down the "is this slot free?" check to expose double submits. */
  availabilityCheckDelayMs?: number;
  formspreeStatus?: number;
  /** Used for the expires_at of sessions handed out at login. */
  nowMs?: number;
  /** Rows already in the updates table. */
  updates?: UpdateRow[];
  /** Ids of the users on the update_editors list. Everyone else is read-only, as in the real database. */
  updateEditors?: string[];
};

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
  'access-control-expose-headers': 'content-range',
};

/** The user id inside the bearer token, or null for the anonymous key. */
function userIdFrom(request: Request): string | null {
  const token = (request.headers()['authorization'] ?? '').replace(/^Bearer\s+/i, '');
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).sub ?? null;
  } catch {
    return null;
  }
}

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });

/**
 * In-memory stand-in for Supabase (auth, bookings and the Updates space) and Formspree.
 * Every call is recorded so tests can assert on what the site actually sent.
 */
export class BackendMock {
  readonly users = new Map<string, { password: string; user: FakeUser }>();
  readonly bookings: BookingRow[];
  readonly insertRequests: Record<string, unknown>[] = [];
  readonly signupRequests: Record<string, unknown>[] = [];
  readonly formspreeRequests: string[] = [];
  readonly updates: UpdateRow[];
  /** Every write the site attempted on the updates table, allowed or not. */
  readonly updateWrites: { method: string; userId: string | null; allowed: boolean; body: unknown }[] = [];
  private nextId = 1;

  constructor(private readonly options: MockOptions = {}) {
    this.bookings = [...(options.bookings ?? [])];
    this.updates = [...(options.updates ?? [])];
  }

  addUser(user: FakeUser, password: string) {
    this.users.set(user.email, { user, password });
    return this;
  }

  async install(page: Page) {
    // Realtime: accept the socket and stay silent so supabase-js does not log reconnect errors.
    await page.routeWebSocket(/\/realtime\/v1\/websocket/, () => {});

    await page.route(`${SUPABASE_URL}/auth/v1/**`, (route, request) => this.handleAuth(route, request));
    await page.route(`${SUPABASE_URL}/rest/v1/bookings**`, (route, request) => this.handleBookings(route, request));
    await page.route(`${SUPABASE_URL}/rest/v1/updates**`, (route, request) => this.handleUpdates(route, request));
    await page.route(`${SUPABASE_URL}/rest/v1/update_editors**`, (route, request) => {
      // Row level security: a signed-in user can read their own entry and nothing else.
      const userId = userIdFrom(request);
      return json(route, 200, userId && this.isEditor(userId) ? [{ user_id: userId }] : []);
    });
    await page.route(FORMSPREE_BOOKING_URL, (route, request) => {
      this.formspreeRequests.push(request.postData() ?? '');
      const status = this.options.formspreeStatus ?? 200;
      return json(route, status, status < 300 ? { ok: true } : { error: 'Formspree is down' });
    });
    return this;
  }

  private session(user: FakeUser) {
    return makeSession(user, this.options.nowMs ?? Date.now());
  }

  private isEditor(userId: string | null) {
    return Boolean(userId && this.options.updateEditors?.includes(userId));
  }

  /** Behaves like the updates table with its row level security policies. */
  private async handleUpdates(route: Route, request: Request) {
    const method = request.method();
    const userId = userIdFrom(request);
    const editor = this.isEditor(userId);
    const id = new URL(request.url()).searchParams.get('id')?.replace(/^eq\./, '');
    const now = new Date(this.options.nowMs ?? Date.now()).toISOString();

    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });

    if (method === 'GET') {
      // Visitors and ordinary accounts get published rows; editors also get drafts.
      return json(route, 200, this.updates.filter((row) => row.published || editor));
    }

    const body = method === 'DELETE' ? null : request.postDataJSON();
    this.updateWrites.push({ method, userId, allowed: editor, body });

    if (method === 'POST') {
      if (!editor) {
        return json(route, 403, {
          code: '42501',
          message: 'new row violates row-level security policy for table "updates"',
        });
      }
      const created = (body as Partial<UpdateRow>[]).map((input) => {
        const published = input.published ?? true;
        const row: UpdateRow = {
          id: `new-${this.nextId++}`,
          title: String(input.title),
          body: String(input.body),
          published,
          published_at: published ? now : null,
          created_at: now,
          updated_at: now,
        };
        this.updates.push(row);
        return row;
      });
      return json(route, 201, created);
    }

    const index = this.updates.findIndex((row) => row.id === id);
    // Rows the account may not touch are skipped without an error, exactly as Postgres does.
    if (!editor || index === -1) return json(route, 200, []);

    if (method === 'PATCH') {
      const before = this.updates[index];
      const input = body as Partial<UpdateRow>;
      const published = input.published ?? before.published;
      const after: UpdateRow = {
        ...before,
        title: input.title ?? before.title,
        body: input.body ?? before.body,
        published,
        published_at: !published ? null : before.published ? before.published_at : now,
        updated_at: now,
      };
      this.updates[index] = after;
      return json(route, 200, [after]);
    }

    if (method === 'DELETE') {
      const [removed] = this.updates.splice(index, 1);
      return json(route, 200, [{ id: removed.id }]);
    }

    return json(route, 405, { message: 'Method not allowed in mock' });
  }

  private async handleAuth(route: Route, request: Request) {
    const url = new URL(request.url());
    const path = url.pathname.replace('/auth/v1', '');
    let body: Record<string, any> = {};
    try {
      body = request.postDataJSON() ?? {};
    } catch {
      // Not every auth call has a JSON body (logout, for one).
    }

    if (path === '/token' && url.searchParams.get('grant_type') === 'password') {
      const account = this.users.get(body.email);
      if (!account || account.password !== body.password) {
        return json(route, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      }
      if (this.options.requireEmailConfirmation && !account.user.email_confirmed_at) {
        return json(route, 400, { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' });
      }
      return json(route, 200, this.session(account.user));
    }

    if (path === '/signup') {
      this.signupRequests.push(body);
      if (this.users.has(body.email)) {
        return json(route, 422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' });
      }
      const confirmed = !this.options.requireEmailConfirmation;
      const user = makeUser(body.email, { confirmed, name: body.data?.display_name });
      this.addUser(user, body.password);
      // With confirmation on, GoTrue returns the bare user and no session.
      return json(route, 200, confirmed ? this.session(user) : user);
    }

    if (path === '/logout') {
      return route.fulfill({ status: 204, headers: cors });
    }

    return json(route, 404, { msg: `Mock has no handler for ${request.method()} ${path}` });
  }

  private async handleBookings(route: Route, request: Request) {
    const url = new URL(request.url());

    if (request.method() === 'GET') {
      const select = url.searchParams.get('select');
      if (select === 'id') {
        // Availability check right before insert: ?date=eq.<iso>&time_slot=eq.<slot>
        if (this.options.availabilityCheckDelayMs) {
          await new Promise((r) => setTimeout(r, this.options.availabilityCheckDelayMs));
        }
        const date = url.searchParams.get('date')?.replace(/^eq\./, '');
        const slot = url.searchParams.get('time_slot')?.replace(/^eq\./, '');
        const taken =
          this.options.slotTakenOnSubmit || this.bookings.some((b) => b.date === date && b.time_slot === slot);
        return json(route, 200, taken ? [{ id: 999 }] : []);
      }
      return json(route, 200, this.bookings.map(({ date, time_slot }) => ({ date, time_slot })));
    }

    if (request.method() === 'POST') {
      const rows = request.postDataJSON() as BookingRow[];
      for (const row of rows) {
        this.insertRequests.push(row);
        // Behave like a unique index on (date, time_slot).
        if (this.bookings.some((b) => b.date === row.date && b.time_slot === row.time_slot)) {
          return json(route, 409, {
            code: '23505',
            message: 'duplicate key value violates unique constraint "bookings_date_time_slot_key"',
          });
        }
        this.bookings.push({ ...row, id: this.nextId++ });
      }
      return route.fulfill({ status: 201, headers: cors, body: '' });
    }

    return json(route, 405, { message: 'Method not allowed in mock' });
  }
}
