import { AdminAnalytics, TopEventAnalyticsItem } from '../../types/admin';
import { EventCategory } from '../../types/event';
import { CATEGORY_LABELS } from '../../utils/constants';
import { formatCurrency, formatLocalDateTime } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface AdminAnalyticsSectionProps {
  analytics: AdminAnalytics;
  onSelectEventAttendees: (eventId: string) => void;
}

const CATEGORY_BAR_COLOR: Record<EventCategory, string> = {
  concert: 'bg-rose-600',
  conference: 'bg-sky-500',
  sports: 'bg-emerald-500',
  theatre: 'bg-amber-500',
};

export function AdminAnalyticsSection({
  analytics,
  onSelectEventAttendees,
}: AdminAnalyticsSectionProps) {
  const maxCategoryRevenue = Math.max(
    1,
    ...analytics.revenueByCategory.map((item) => item.revenue),
  );

  const daily = analytics.dailyBookings ?? [];
  const maxDailyRevenue = Math.max(1, ...daily.map((d) => d.revenue));

  const totalBookings = analytics.confirmedBookingsCount + analytics.cancelledBookingsCount;
  const confirmedPct =
    totalBookings > 0 ? Math.round((analytics.confirmedBookingsCount / totalBookings) * 100) : 0;
  const cancelledPct = totalBookings > 0 ? 100 - confirmedPct : 0;

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const confirmedArc = (confirmedPct / 100) * circumference;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/90 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Revenue
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold text-slate-900">
            {formatCurrency(analytics.totalRevenue)}
          </p>
          <p className="mt-1 text-xs font-medium text-emerald-700">
            {analytics.confirmedBookingsCount} confirmed bookings
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/90 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Tickets Sold
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold text-slate-900">
            {analytics.totalTicketsSold.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {analytics.cancelledBookingsCount} cancelled bookings
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/90 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Occupancy Rate
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold text-rose-600">
            {analytics.occupancyRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {analytics.seatsAvailable.toLocaleString()} of {analytics.totalSeats.toLocaleString()}{' '}
            seats open
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/90 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Active Events
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold text-slate-900">
            {analytics.upcomingEvents}
          </p>
          <p className="mt-1 text-xs text-slate-500">{analytics.totalEvents} total catalog</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-rose-600">
              Organizer Payout Summary
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Estimated settlement after 5% StagePass platform fee
            </p>
          </div>
          <div className="grid grid-cols-3 gap-6 text-right">
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">Gross</p>
              <p className="mt-0.5 font-display text-base font-bold text-slate-900">
                {formatCurrency(analytics.totalRevenue)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">Platform Fee (5%)</p>
              <p className="mt-0.5 font-display text-base font-bold text-slate-600">
                -{formatCurrency(Number((analytics.totalRevenue * 0.05).toFixed(2)))}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">Net Payout</p>
              <p className="mt-0.5 font-display text-base font-extrabold text-emerald-700">
                {formatCurrency(Number((analytics.totalRevenue * 0.95).toFixed(2)))}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl bg-white p-6 ring-1 ring-slate-200/90 shadow-xs lg:col-span-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                7-Day Revenue &amp; Ticket Trend
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Daily confirmed ticket sales over the last 7 days
              </p>
            </div>
            <Badge variant="emerald">Last 7 days</Badge>
          </div>

          <div className="mt-6 flex h-48 items-end justify-between gap-2 sm:gap-4">
            {daily.map((day) => {
              const heightPct = day.revenue > 0 ? Math.max(10, Math.round((day.revenue / maxDailyRevenue) * 100)) : 4;
              const shortLabel = new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, {
                weekday: 'short',
              });
              return (
                <div
                  key={day.date}
                  title={`${day.date}: ${day.ticketsSold} tickets (${formatCurrency(day.revenue)})`}
                  className="group flex flex-1 flex-col items-center gap-2"
                >
                  <span className="text-[11px] font-semibold text-slate-500 opacity-0 transition-opacity group-hover:opacity-100">
                    {day.ticketsSold}t
                  </span>
                  <div className="flex h-36 w-full items-end justify-center rounded-xl bg-slate-50 p-1">
                    <div
                      className={`w-full max-w-[2.5rem] rounded-lg transition-all duration-300 ${
                        day.revenue > 0
                          ? 'bg-rose-600 group-hover:bg-rose-500'
                          : 'bg-slate-200'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-500">{shortLabel}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl bg-white p-6 ring-1 ring-slate-200/90 shadow-xs lg:col-span-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">Booking Health</h2>
            <p className="mt-0.5 text-xs text-slate-500">Confirmed vs cancelled ratio</p>
          </div>

          <div className="my-4 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              <svg className="h-32 w-32 -rotate-90" viewBox="0 0 112 112">
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="12"
                />
                {totalBookings > 0 && (
                  <circle
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="12"
                    strokeDasharray={`${confirmedArc} ${circumference}`}
                    strokeLinecap="round"
                  />
                )}
              </svg>
              <div className="absolute text-center">
                <p className="font-display text-xl font-extrabold text-slate-900">
                  {confirmedPct}%
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Confirmed
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <span className="text-slate-600">
                Confirmed ({analytics.confirmedBookingsCount})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              <span className="text-slate-600">
                Cancelled ({cancelledPct}%)
              </span>
            </div>
          </div>
        </section>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-rose-600">
              Organizer Payout Summary
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Estimated settlement after 5% StagePass platform fee
            </p>
          </div>
          <div className="grid grid-cols-3 gap-6 text-right">
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">Gross</p>
              <p className="mt-0.5 font-display text-base font-bold text-slate-900">
                {formatCurrency(analytics.totalRevenue)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">Platform Fee (5%)</p>
              <p className="mt-0.5 font-display text-base font-bold text-slate-600">
                -{formatCurrency(Number((analytics.totalRevenue * 0.05).toFixed(2)))}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">Net Payout</p>
              <p className="mt-0.5 font-display text-base font-extrabold text-emerald-700">
                {formatCurrency(Number((analytics.totalRevenue * 0.95).toFixed(2)))}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl bg-white p-6 ring-1 ring-slate-200/90 shadow-xs lg:col-span-5">
          <h2 className="font-display text-base font-bold text-slate-900">Revenue by Category</h2>
          <p className="mt-0.5 text-xs text-slate-500">Confirmed ticket sales across categories</p>

          <div className="mt-5 space-y-4">
            {analytics.revenueByCategory.length === 0 ? (
              <p className="text-sm text-slate-500">No category data yet.</p>
            ) : (
              analytics.revenueByCategory.map((item) => {
                const widthPct = Math.max(4, Math.round((item.revenue / maxCategoryRevenue) * 100));
                return (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {CATEGORY_LABELS[item.category]} ({item.eventsCount})
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatCurrency(item.revenue)} &middot; {item.ticketsSold} sold
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${CATEGORY_BAR_COLOR[item.category]}`}
                        style={{ width: `${item.revenue > 0 ? widthPct : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/90 shadow-xs lg:col-span-7">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="font-display text-base font-bold text-slate-900">Top Performing Events</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Ranked by confirmed ticket revenue and seat fill rate
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Sold / Fill</th>
                  <th className="px-5 py-3">Revenue</th>
                  <th className="px-5 py-3 text-right">Attendees</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.topEvents.map((ev: TopEventAnalyticsItem) => {
                  const fillPct =
                    ev.totalSeats > 0
                      ? Math.round(((ev.totalSeats - ev.seatsAvailable) / ev.totalSeats) * 100)
                      : 0;
                  return (
                    <tr key={ev.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{ev.name}</p>
                        <p className="text-xs text-slate-500">
                          {ev.eventCode} &middot; {formatLocalDateTime(ev.dateTime)}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="space-y-1">
                          <Badge variant="emerald">{ev.ticketsSold} sold ({fillPct}%)</Badge>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap font-bold text-slate-900">
                        {formatCurrency(ev.revenue)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onSelectEventAttendees(ev.id)}
                        >
                          View list
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
