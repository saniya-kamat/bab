import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { cancelBooking, getMyBookings, type MyBooking } from "../lib/api";
import { formatWhen } from "../lib/format";
import BookingsTable from "../components/BookingsTable";
import { EmptyState, ErrorMessage, LoadingMessage } from "../components/States";

type Loaded = { upcoming: MyBooking[]; earlier: MyBooking[] };

export default function MyBookings() {
  const { user } = useAuth();
  const [data, setData] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getMyBookings(user.id)
      .then((rows) => {
        if (cancelled) return;
        const now = Date.now();
        const isUpcoming = (b: MyBooking) =>
          (b.status === "pending" || b.status === "approved") &&
          new Date(b.endsAt).getTime() > now;
        setData({
          upcoming: rows
            .filter(isUpcoming)
            .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
          earlier: rows.filter((b) => !isUpcoming(b)),
        });
        setLoadError(null);
      })
      .catch((e: Error) => {
        if (!cancelled) setLoadError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [user, reloadKey]);

  async function handleCancel(booking: MyBooking) {
    const when = formatWhen(booking.startsAt, booking.endsAt);
    const ok = window.confirm(
      `Cancel your booking for ${booking.roomName} on ${when.date}, ${when.time}?`
    );
    if (!ok) return;
    setActionError(null);
    setNotice("");
    try {
      await cancelBooking(booking.id);
      setNotice(
        `Booking for ${booking.roomName} on ${when.date} was cancelled.`
      );
      setReloadKey((k) => k + 1);
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Could not cancel the booking."
      );
    }
  }

  const total = data ? data.upcoming.length + data.earlier.length : 0;

  return (
    <>
      <h1>My bookings</h1>
      <p className="lede">Requests you have made, and where each one stands.</p>

      <p role="status" className="notice">
        {notice}
      </p>
      {actionError && <ErrorMessage message={actionError} />}

      {loadError ? (
        <ErrorMessage
          message={loadError}
          onRetry={() => {
            setLoadError(null);
            setReloadKey((k) => k + 1);
          }}
        />
      ) : !data ? (
        <LoadingMessage>Loading your bookings…</LoadingMessage>
      ) : total === 0 ? (
        <EmptyState title="No bookings yet">
          <p>
            When you request a room, it will show up here.{" "}
            <Link to="/">Find a room</Link>.
          </p>
        </EmptyState>
      ) : (
        <>
          <BookingsTable
            id="upcoming-heading"
            title="Upcoming"
            bookings={data.upcoming}
            emptyText="Nothing upcoming."
            onCancel={handleCancel}
          />
          <BookingsTable
            id="earlier-heading"
            title="Earlier"
            bookings={data.earlier}
            emptyText="Nothing here yet."
          />
        </>
      )}
    </>
  );
}
