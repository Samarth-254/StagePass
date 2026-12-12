import { AdminService } from '../../src/services/admin.service';
import { FakeClock } from '../helpers/FakeClock';

describe('AdminService (check-in and CSV export)', () => {
  const now = new Date('2026-12-12T10:00:00.000Z');
  const clock = new FakeClock(now);

  const sampleBooking = {
    id: '14284880-1111-4222-8333-444444444444',
    eventId: 'ev-1',
    userId: 'u-1',
    tickets: 2,
    totalPriceCents: 110000,
    status: 'confirmed' as const,
    bookedAt: new Date('2026-12-10T08:00:00.000Z'),
    cancelledAt: null,
    checkedInAt: null as Date | null,
    attendeeName: 'Aarav Sharma',
    attendeeEmail: 'aarav@example.com',
    attendeePhone: '9876543210',
    accountUser: { id: 'u-1', name: 'Aarav', email: 'aarav@example.com' },
    event: {
      id: 'ev-1',
      eventCode: 'CON-MUM-01',
      name: 'Indie Monsoon, Live',
      venue: 'NSCI Dome, Mumbai',
      category: 'concert' as const,
      dateTime: new Date('2026-12-18T13:30:00.000Z'),
    },
  };

  it('checks in a valid confirmed booking via STAGEPASS QR payload or #passCode', async () => {
    const fakeModel = {
      getAnalytics: jest.fn(),
      listBookings: jest.fn(),
      findBookingForCheckIn: jest.fn().mockResolvedValue({ ...sampleBooking }),
      markCheckedIn: jest.fn().mockResolvedValue({
        ...sampleBooking,
        checkedInAt: now,
      }),
    };

    const service = new AdminService(fakeModel as never, clock);
    const result = await service.checkInBooking(
      'STAGEPASS:14284880-1111-4222-8333-444444444444',
    );

    expect(fakeModel.findBookingForCheckIn).toHaveBeenCalledWith(
      '14284880-1111-4222-8333-444444444444',
    );
    expect(fakeModel.markCheckedIn).toHaveBeenCalledWith(sampleBooking.id, now);
    expect(result.checkedInAt).toBe(now.toISOString());
    expect(result.passCode).toBe('#14284880');
  });

  it('rejects check-in with 404 when not found, 409 when cancelled, and 409 when already checked in', async () => {
    const fakeModel = {
      getAnalytics: jest.fn(),
      listBookings: jest.fn(),
      findBookingForCheckIn: jest.fn(),
      markCheckedIn: jest.fn(),
    };
    const service = new AdminService(fakeModel as never, clock);

    fakeModel.findBookingForCheckIn.mockResolvedValueOnce(null);
    await expect(service.checkInBooking('#14284880')).rejects.toMatchObject({
      statusCode: 404,
      code: 'BOOKING_NOT_FOUND',
    });

    fakeModel.findBookingForCheckIn.mockResolvedValueOnce({
      ...sampleBooking,
      status: 'cancelled',
    });
    await expect(service.checkInBooking('#14284880')).rejects.toMatchObject({
      statusCode: 409,
      code: 'ALREADY_CANCELLED',
    });

    fakeModel.findBookingForCheckIn.mockResolvedValueOnce({
      ...sampleBooking,
      checkedInAt: new Date('2026-12-12T09:00:00.000Z'),
    });
    await expect(service.checkInBooking('#14284880')).rejects.toMatchObject({
      statusCode: 409,
      code: 'ALREADY_CHECKED_IN',
    });
  });

  it('exports bookings as CSV with formula-injection protection and proper quoting', async () => {
    const fakeModel = {
      getAnalytics: jest.fn(),
      listBookings: jest.fn().mockResolvedValue({
        items: [
          {
            ...sampleBooking,
            attendeeName: '=HYPERLINK("http://evil")',
          },
        ],
        total: 1,
      }),
      findBookingForCheckIn: jest.fn(),
      markCheckedIn: jest.fn(),
    };

    const service = new AdminService(fakeModel as never, clock);
    const csv = await service.exportBookingsCsv({});

    const lines = csv.trim().split('\n');
    expect(lines[0]).toContain('Pass ID,Attendee Name,Attendee Email');
    expect(lines[1]).toContain('#14284880');
    expect(lines[1]).toContain("'=HYPERLINK");
    expect(lines[1]).toContain('"Indie Monsoon, Live"');
    expect(lines[1]).toContain('1100.00');
  });
});
