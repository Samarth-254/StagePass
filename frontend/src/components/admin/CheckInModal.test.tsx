import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CheckInModal } from './CheckInModal';

describe('CheckInModal camera QR scanning', () => {
  const originalMediaDevices = navigator.mediaDevices;
  const originalBarcodeDetector = (window as unknown as { BarcodeDetector?: unknown })
    .BarcodeDetector;

  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: originalMediaDevices,
      configurable: true,
    });
    (window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector =
      originalBarcodeDetector;
    vi.restoreAllMocks();
  });

  it('attaches MediaStream to video element after mount and submits detected QR code', async () => {
    const stopTrack = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: stopTrack }],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
      configurable: true,
    });

    const detectMock = vi.fn().mockResolvedValue([{ rawValue: 'STAGEPASS:12345678' }]);
    (window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector = class {
      detect = detectMock;
    };

    const playMock = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockResolvedValue(undefined);

    const onCheckIn = vi.fn().mockResolvedValue({
      booking: {
        id: 'b1',
        passCode: '#12345678',
        attendeeName: 'Demo User',
        attendeeEmail: 'demo@example.com',
        attendeePhone: null,
        tickets: 1,
        totalPrice: 500,
        status: 'confirmed',
        bookedAt: new Date().toISOString(),
        checkedInAt: new Date().toISOString(),
        event: {
          id: 'e1',
          name: 'Test Event',
          eventCode: 'EVT-1',
          venue: 'Mumbai',
          dateTime: new Date().toISOString(),
        },
      },
    });

    render(
      <CheckInModal
        isOpen={true}
        onClose={vi.fn()}
        onCheckIn={onCheckIn}
        isCheckingIn={false}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start Camera Scan' }));
    });

    const video = document.querySelector('video') as HTMLVideoElement | null;
    expect(video).not.toBeNull();
    expect(video?.srcObject).toBe(fakeStream);
    expect(playMock).toHaveBeenCalled();

    Object.defineProperty(video!, 'readyState', { value: 4, configurable: true });

    await waitFor(
      () => {
        expect(onCheckIn).toHaveBeenCalledWith('STAGEPASS:12345678');
      },
      { timeout: 2000 },
    );
  });
});
