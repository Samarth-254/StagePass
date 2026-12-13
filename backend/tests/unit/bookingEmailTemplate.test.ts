import { buildBookingConfirmationEmail } from '../../src/utils/bookingEmailTemplate';

describe('buildBookingConfirmationEmail', () => {
  it('renders a District-style StagePass confirmation email with QR, IST date/time, directions, and attendee details', () => {
    const result = buildBookingConfirmationEmail({
      booking: {
        id: '82cef816-1234-4abc-9def-000000000001',
        eventId: 'evt-1',
        userId: 'usr-1',
        tickets: 2,
        totalPrice: 2998,
        status: 'confirmed',
        bookedAt: '2026-12-13T11:30:00.000Z',
        event: {
          id: 'evt-1',
          eventCode: 'CON-MUM-01',
          name: 'Indie Monsoon Live & <Unplugged>',
          venue: 'NSCI Dome, Worli, Mumbai',
          dateTime: '2026-12-17T14:00:00.000Z',
        },
      },
      attendee: {
        name: 'Samarth Nagpal',
        email: 'samarth@example.com',
        phone: '9876543210',
      },
    });

    expect(result.subject).toContain('Here are your tickets!');
    expect(result.subject).toContain('#82CEF816');
    expect(result.htmlContent).toContain('StagePass');
    expect(result.htmlContent).toContain('#82CEF816');
    expect(result.htmlContent).toContain('2 Tickets');
    expect(result.htmlContent).toContain('Scan QR code at the venue');
    expect(result.htmlContent).toContain(
      encodeURIComponent('STAGEPASS:82cef816-1234-4abc-9def-000000000001'),
    );
    expect(result.htmlContent).toContain('Get Directions');
    expect(result.htmlContent).toContain(
      encodeURIComponent('NSCI Dome, Worli, Mumbai'),
    );
    expect(result.htmlContent).toContain('Samarth Nagpal');
    expect(result.htmlContent).toContain('9876543210');
    expect(result.htmlContent).toContain('IST');
    expect(result.htmlContent).toContain('2,998.00');
    // Escapes HTML characters
    expect(result.htmlContent).not.toContain('<Unplugged>');
    expect(result.htmlContent).toContain('&lt;Unplugged&gt;');
  });

  it('shows Free when totalPrice is 0', () => {
    const result = buildBookingConfirmationEmail({
      booking: {
        id: '11111111-1234-4abc-9def-000000000001',
        eventId: 'evt-2',
        userId: 'usr-1',
        tickets: 1,
        totalPrice: 0,
        status: 'confirmed',
        bookedAt: '2026-12-13T11:30:00.000Z',
        event: {
          id: 'evt-2',
          eventCode: 'CONF-HYD-02',
          name: 'Open Source Builders Meetup',
          venue: 'HICC Novotel, Hyderabad',
          dateTime: '2026-12-21T05:00:00.000Z',
        },
      },
      attendee: {
        name: 'Aarav',
        email: 'aarav@example.com',
        phone: '9999999999',
      },
    });

    expect(result.htmlContent).toContain('1 Ticket');
    expect(result.htmlContent).toContain('Free');
  });
});
