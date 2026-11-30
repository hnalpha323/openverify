import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VerificationImage } from './verification-image';

const FILE = 'file_01JB0000000000000000000001';

describe('VerificationImage', () => {
  it('keeps the ID-1 frame when the image is hidden, so the document reads as a document', () => {
    render(
      <VerificationImage
        fileId={FILE}
        alt="Government ID, front"
        media="hidden"
        caption="Front"
        frame="id-1"
      />,
    );

    const frame = screen.getByText('Hidden').closest('[data-frame]');
    expect(frame).toHaveAttribute('data-frame', 'id-1');
    expect(frame).toHaveClass('aspect-[85.6/53.98]');
  });

  it('draws no frame for an image that is not a document side', () => {
    const { container } = render(
      <VerificationImage fileId={FILE} alt="Selfie, center" media="visible" caption="Center" />,
    );

    expect(container.querySelector('[data-frame]')).toBeNull();
    expect(screen.getByRole('img', { name: 'Selfie, center' })).toHaveClass('h-48');
  });

  it('frames a selfie pose as a 3:4 portrait, with the same corner marks', () => {
    render(
      <VerificationImage
        fileId={FILE}
        alt="Selfie, center"
        media="visible"
        caption="Center"
        frame="portrait"
      />,
    );

    const frame = screen.getByRole('img', { name: 'Selfie, center' }).closest('[data-frame]');
    expect(frame).toHaveAttribute('data-frame', 'portrait');
    expect(frame).toHaveClass('aspect-[3/4]');
    expect(frame?.querySelectorAll('[data-decoration="corner"]')).toHaveLength(4);
  });
});
