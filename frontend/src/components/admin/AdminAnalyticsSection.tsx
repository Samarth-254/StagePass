import { AdminAnalytics, TopEventAnalyticsItem } from '../../types/admin';
import { CATEGORY_LABELS } from '../../utils/constants';
import { formatCurrency, formatLocalDateTime } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface AdminAnalyticsSectionProps {
  analytics: AdminAnalytics;
  onSelectEventAttendees: (eventId: string) => void;
}

export function AdminAnalyticsSection({
  analytics,
  onSelectEventAttendees,
}: AdminAnalyticsSectionProps) {
  const maxCategoryRevenue = Math.max(
    1,
    ...analytics.revenueByCategory.map((item) => item.revenue),
  );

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
          <p className="mt-1 text-xs text-emerald-700 font-medium">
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
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-rose-600"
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
            <p className="mt-0.5 text-xs text-slate-500">Ranked by confirmed ticket revenue</p>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Sold</th>
                  <th className="px-5 py-3">Revenue</th>
                  <th className="px-5 py-3 text-right">Attendees</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.topEvents.map((ev: TopEventAnalyticsItem) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{ev.name}</p>
                      <p className="text-xs text-slate-500">
                        {ev.eventCode} &middot; {formatLocalDateTime(ev.dateTime)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <Badge variant="emerald">{ev.ticketsSold} tickets</Badge>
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
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
