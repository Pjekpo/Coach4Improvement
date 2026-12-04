// Pure booking helpers used by src/pages/BookingPage.tsx.
// Kept free of React and Supabase so they can be unit tested with Vitest.
import { z } from 'zod';

export const timeSlots = Array.from({ length: 9 }, (_, i) => `${String(9 + i).padStart(2, '0')}:00`);

export const bookingSchema = z.object({
  date: z.date(),
  timeSlot: z.string().min(1, 'Choose a time slot'),
  fullName: z.string().min(1, 'Full name is required'),
  phone: z.string().min(1, 'Phone number is required'),
  serviceNeed: z.string().min(1, 'Please tell us what you need'),
  notes: z.string().optional(),
});

export type BookingInput = z.infer<typeof bookingSchema>;
export type SlotMap = Record<string, Set<string>>;
export type BookingRow = { date?: string | null; time_slot?: string | null };

/** Calendar key (YYYY-MM-DD) used to group bookings by day. */
export const dateKey = (d: Date) => d.toISOString().split('T')[0];

/** A booking with no time slot blocks the whole day. */
export const normalizeSlot = (value?: string | null) => value?.trim() || 'ALL';

export const isFullyBooked = (slots: Set<string>) => {
  if (slots.has('ALL')) return true;
  return timeSlots.every((slot) => slots.has(slot));
};

/** Groups rows from the bookings table into date key -> booked slots. */
export function buildSlotMap(rows: BookingRow[]): SlotMap {
  const map: SlotMap = {};
  rows.forEach((row) => {
    if (!row.date) return;
    const key = row.date.split('T')[0];
    const slot = normalizeSlot(row.time_slot);
    if (!map[key]) map[key] = new Set();
    map[key].add(slot);
  });
  return map;
}

/** Date keys where every slot (or the whole day) is taken. */
export function fullyBookedDates(map: SlotMap): Set<string> {
  return new Set(
    Object.entries(map)
      .filter(([, slots]) => isFullyBooked(slots))
      .map(([key]) => key)
  );
}

/** Slots still free on the chosen date. */
export function availableSlotsFor(date: Date | undefined, bookedSlots: SlotMap): string[] {
  if (!date) return timeSlots;
  const booked = bookedSlots[dateKey(date)];
  if (!booked) return timeSlots;
  if (booked.has('ALL')) return [];
  return timeSlots.filter((slot) => !booked.has(slot));
}

export function buildBookingNotes(serviceNeed: string, notes?: string): string {
  return [`Service requested: ${serviceNeed}`, notes ? `Additional info: ${notes}` : null]
    .filter(Boolean)
    .join('\n');
}

/** Row inserted into the Supabase bookings table. */
export function buildBookingPayload(data: BookingInput, userId: string | null) {
  const combinedNotes = buildBookingNotes(data.serviceNeed, data.notes);
  return {
    date: data.date.toISOString(),
    time_slot: data.timeSlot,
    full_name: data.fullName,
    phone: data.phone,
    notes: combinedNotes || null,
    user_id: userId,
  };
}

/** Label sent to Formspree, e.g. "20 Jan 2027". */
export const formspreeDateLabel = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
