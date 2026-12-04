import { useCallback, useEffect, useMemo, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import { z } from 'zod';
import BookingGate from '@/features/booking/BookingGate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/auth/AuthProvider';
import { Analytics } from '@/lib/analytics';
import {
  bookingApi,
  BookingApiError,
  formatTime,
  fromDateKey,
  toDateKey,
  type ServiceOption,
  type Slot,
} from '@/lib/bookingApi';
import { toast } from 'sonner@2.0.3';

// The API returns up to 62 days per request: today plus 61 days.
const DAYS_AHEAD = 61;

const schema = z.object({
  serviceId: z.number().int().positive('Choose a service'),
  date: z.date({ required_error: 'Choose a date' }),
  startTime: z.string({ required_error: 'Choose a time slot' }).min(1, 'Choose a time slot'),
  fullName: z.string().trim().min(1, 'Full name is required'),
  phone: z.string().trim().min(1, 'Phone number is required'),
  notes: z.string().optional(),
});

/**
 * Booking page backed by the .NET Booking API. Used instead of the Supabase
 * BookingPage when VITE_BOOKING_API_URL is set (see App.tsx).
 */
export default function ApiBookingPage() {
  const { user } = useAuth();
  const isSignedIn = !!user;

  const [services, setServices] = useState<ServiceOption[]>([]);
  const [slotsByDate, setSlotsByDate] = useState<Record<string, Slot[]>>({});
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [date, setDate] = useState<Date | undefined>(undefined);
  const [startTime, setStartTime] = useState<string | undefined>(undefined);
  const [serviceId, setServiceId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const lastDay = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + DAYS_AHEAD);
    return d;
  }, [today]);

  const loadAvailability = useCallback(async () => {
    setLoadingSlots(true);
    try {
      const days = await bookingApi.availability(toDateKey(today), toDateKey(lastDay));
      setSlotsByDate(Object.fromEntries(days.map((day) => [day.date, day.slots])));
    } catch {
      toast.error('Could not load available times. Please try again later.');
    } finally {
      setLoadingSlots(false);
    }
  }, [today, lastDay]);

  useEffect(() => {
    bookingApi
      .services()
      .then(setServices)
      .catch(() => toast.error('Could not load services. Please try again later.'));
    loadAvailability();
  }, [loadAvailability]);

  // Prefill the name from the signed-in account.
  useEffect(() => {
    const displayName = (user?.user_metadata as { display_name?: string } | undefined)?.display_name;
    if (displayName) setFullName((current) => current || displayName);
  }, [user]);

  // A new date means the previous time may not exist that day.
  useEffect(() => {
    setStartTime(undefined);
  }, [date]);

  const fullyBookedDates = useMemo(
    () =>
      Object.entries(slotsByDate)
        .filter(([, slots]) => slots.length === 0)
        .map(([key]) => fromDateKey(key)),
    [slotsByDate],
  );

  const slotsForDate = date ? slotsByDate[toDateKey(date)] ?? [] : [];

  const completeBooking = async () => {
    const parsed = schema.safeParse({
      serviceId: Number(serviceId),
      date,
      startTime,
      fullName,
      phone,
      notes: notes.trim() || undefined,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Please complete the form.');
      return;
    }

    setSubmitting(true);
    try {
      const booking = await bookingApi.createBooking({
        serviceId: parsed.data.serviceId,
        date: toDateKey(parsed.data.date),
        startTime: parsed.data.startTime,
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        notes: parsed.data.notes,
      });

      Analytics.BookingCompleted();
      const dateLabel = fromDateKey(booking.date).toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      });
      toast.success(`Booking confirmed: ${booking.serviceName}, ${dateLabel} at ${formatTime(booking.startTime)}.`);
      setStartTime(undefined);
      setNotes('');
    } catch (error) {
      if (error instanceof BookingApiError && error.status === 401) {
        toast.error('Your session has expired. Please sign in again.');
      } else if (error instanceof Error) {
        // 409 "slot no longer available" and validation messages come straight from the API.
        toast.error(error.message);
      } else {
        toast.error('Unable to save your booking. Please try again.');
      }
    } finally {
      setSubmitting(false);
      await loadAvailability();
    }
  };

  return (
    <div className="container mx-auto flex max-w-4xl flex-col items-center px-4 py-12">
      <div className="w-full max-w-2xl text-center">
        <h1 className="mb-4">Book Your Consultation</h1>
        <h2 className="mb-6 text-muted-foreground">Pick a preferred date</h2>
      </div>

      <BookingGate onBlocked={() => {}}>
        {({ canBook, requestBook }) => (
          <div className="w-full max-w-2xl space-y-4">
            {!isSignedIn && (
              <div className="rounded-md border border-slate-200 bg-white p-3 text-center text-sm">
                Sign in or create an account to choose a date and enter your details.
                <div className="mt-2 flex justify-center">
                  <Button type="button" variant="outline" onClick={requestBook}>
                    Sign in or create account
                  </Button>
                </div>
              </div>
            )}

            <div className={`flex justify-center ${!isSignedIn ? 'pointer-events-none opacity-60' : ''}`}>
              <DayPicker
                mode="single"
                selected={date}
                onSelect={setDate}
                fromDate={today}
                toDate={lastDay}
                disabled={[{ before: today }, { after: lastDay }, ...fullyBookedDates]}
              />
            </div>

            {loadingSlots && <p className="text-center text-sm text-muted-foreground">Loading available times...</p>}

            {date && !loadingSlots && (
              <div
                className={`space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${!isSignedIn ? 'pointer-events-none opacity-60' : ''}`}
              >
                <h3 className="font-semibold text-slate-800">Choose a time</h3>
                {slotsForDate.length === 0 ? (
                  <p className="text-sm text-amber-600">There are no free times on this date.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {slotsForDate.map((slot) => (
                      <Button
                        key={slot.startTime}
                        type="button"
                        variant={startTime === slot.startTime ? 'default' : 'outline'}
                        disabled={!isSignedIn}
                        className={startTime === slot.startTime ? '' : 'bg-white'}
                        onClick={() => setStartTime(slot.startTime)}
                      >
                        {formatTime(slot.startTime)}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div
              className={`grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${!isSignedIn ? 'pointer-events-none opacity-60' : ''}`}
            >
              <div className="grid gap-2">
                <Label htmlFor="service">What service do you need?</Label>
                <Select value={serviceId} onValueChange={setServiceId} disabled={!isSignedIn}>
                  <SelectTrigger id="service">
                    <SelectValue placeholder="Select a service" />
                  </SelectTrigger>
                  <SelectContent>
                    {services.map((service) => (
                      <SelectItem key={service.id} value={String(service.id)}>
                        {service.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  disabled={!isSignedIn}
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="phone">Phone number</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+44 7123 456 789"
                  disabled={!isSignedIn}
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="notes">Additional information</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share anything we should know before the call."
                  rows={4}
                  disabled={!isSignedIn}
                />
              </div>
            </div>

            <div className="flex justify-center">
              <Button
                disabled={submitting}
                onClick={() => {
                  if (!canBook) {
                    requestBook();
                    return;
                  }
                  completeBooking();
                }}
              >
                {submitting ? 'Booking...' : 'Book consultation'}
              </Button>
            </div>
          </div>
        )}
      </BookingGate>
    </div>
  );
}
