/**
 * Workflow 12L wave 2: a document capture reports its camera's facts (the selfie submit already
 * takes a snapshot of its track), so `virtual-camera-suspected` covers the document camera too.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentCameraFacts, resetCameraFacts } from '../signals/camera-facts';
import { cameraDeliversFrame, fakeCamera } from '../testing/fake-camera';
import { jpegBlob } from '../testing/flow-fixtures';
import { renderWithFlow } from '../test-utils';
import { CameraCapture } from './camera-capture';

afterEach(() => {
  resetCameraFacts();
});

function renderCamera(guide: 'document' | 'face') {
  const camera = fakeCamera();
  camera.captureDocument.mockResolvedValue({
    photo: jpegBlob(),
    width: 3000,
    height: 4000,
    check: { guideWidthPx: 2550, sharpness: 0.9, problem: null },
  });
  renderWithFlow(
    <CameraCapture
      facingMode="environment"
      guide={guide}
      mirrored={false}
      onCapture={vi.fn()}
      onCancel={vi.fn()}
    />,
    { environment: camera.environment },
  );
  return camera;
}

describe('CameraCapture: the document camera’s facts (12L wave 2)', () => {
  it('reports the document capture’s track after a photo', async () => {
    renderCamera('document');
    await cameraDeliversFrame();
    expect(currentCameraFacts()['camera-capture']).toBe('none');
    await userEvent.click(screen.getByRole('button', { name: 'Capture' }));
    expect(currentCameraFacts()).toEqual({
      'virtual-camera-suspected': false,
      'camera-capture': 'document',
    });
  });

  it('reports nothing for a face photo, which the selfie submit covers', async () => {
    renderCamera('face');
    await cameraDeliversFrame();
    await userEvent.click(screen.getByRole('button', { name: 'Capture' }));
    expect(currentCameraFacts()['camera-capture']).toBe('none');
  });
});
