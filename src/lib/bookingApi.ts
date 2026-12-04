// Client for the .NET Booking API (github.com/Pjekpo/booking-api).
// Active only when VITE_BOOKING_API_URL is set; otherwise the site keeps using Supabase.

const baseUrl = (import.meta.env.VITE_BOOKING_API_URL as string | undefined)?.trim().replace(/\/+$/, '');

export const bookingApiEnabled = Boolean(baseUrl);

export type ApiUser = {
  id: string;
  email: string;
  fullName: string;
  role: 'Client' | 'Admin';
};

export type AuthResponse = {
  accessToken: string;
  expiresAtUtc: string;
  user: ApiUser;
};

export type ServiceOption = {
  id: number;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number;
  isActive: boolean;
};

export type Slot = {
  startTime: string; // "09:00:00"
  endTime: string;
};

export type AvailabilityDay = {
  date: string; // "2026-12-10"
  slots: Slot[];
};

export type Booking = {
  id: string;
  serviceId: number;
  serviceName: string;
  date: string;
  startTime: string;
  endTime: string;
  fullName: string;
  phone: string;
  notes: string | null;
  status: 'Confirmed' | 'Cancelled';
  createdAtUtc: string;
};

export type CreateBookingInput = {
  serviceId: number;
  date: string;
  startTime: string;
  fullName: string;
  phone: string;
  notes?: string;
};

/** Error carrying the API's HTTP status and problem-details code, e.g. "bookings.slot_unavailable". */
export class BookingApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'BookingApiError';
  }
}

// ---- Session storage -------------------------------------------------------

const SESSION_KEY = 'booking-api-session';

export type StoredSession = AuthResponse;

export function loadSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as StoredSession;
    if (new Date(session.expiresAtUtc).getTime() <= Date.now()) {
      window.localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession) {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable (private mode); the user stays signed in for this page view only.
  }
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Nothing to clear.
  }
}

// ---- HTTP ------------------------------------------------------------------

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!baseUrl) {
    throw new Error('VITE_BOOKING_API_URL is not set.');
  }

  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body) headers.set('Content-Type', 'application/json');

  const token = loadSession()?.accessToken;
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code: string | undefined;
    try {
      const problem = (await response.json()) as { title?: string; code?: string };
      message = problem.title ?? message;
      code = problem.code;
    } catch {
      // Body was not JSON.
    }
    throw new BookingApiError(response.status, message, code);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const bookingApi = {
  register: (email: string, password: string, fullName: string) =>
    request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, fullName }),
    }),

  login: (email: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  me: () => request<ApiUser>('/api/auth/me'),

  services: () => request<ServiceOption[]>('/api/services'),

  availability: (from: string, to: string) =>
    request<AvailabilityDay[]>(`/api/availability?from=${from}&to=${to}`),

  createBooking: (input: CreateBookingInput) =>
    request<Booking>('/api/bookings', { method: 'POST', body: JSON.stringify(input) }),

  myBookings: () => request<Booking[]>('/api/bookings/mine'),
};

// ---- Helpers ---------------------------------------------------------------

/** Local calendar date as YYYY-MM-DD (toISOString would shift dates across midnight in BST). */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** "09:00:00" -> "09:00" */
export const formatTime = (time: string) => time.slice(0, 5);

/** Parses "YYYY-MM-DD" as a local date (new Date("YYYY-MM-DD") would treat it as UTC). */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
