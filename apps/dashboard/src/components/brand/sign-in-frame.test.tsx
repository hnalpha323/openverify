import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SignInFrame } from './sign-in-frame';

describe('SignInFrame', () => {
  it('is the page main, with the wordmark over a card headed by the page title', () => {
    render(
      <SignInFrame title="Sign in to OpenVerify">
        <p>form</p>
      </SignInFrame>,
    );

    const main = screen.getByRole('main');
    expect(main).toHaveTextContent(/^OpenVerify/);
    const card = screen.getByRole('region', { name: 'Sign in to OpenVerify' });
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to OpenVerify' })).toBeVisible();
    expect(card).toHaveTextContent('form');
  });

  it('dresses the card as a document: a rosette and a microtext rule, both decorative', () => {
    render(<SignInFrame title="Join OpenVerify">x</SignInFrame>);

    const card = screen.getByRole('region', { name: 'Join OpenVerify' });
    for (const kind of ['rosette', 'microtext']) {
      expect(card.querySelector(`[data-decoration="${kind}"]`), kind).toHaveAttribute(
        'aria-hidden',
        'true',
      );
    }
  });
});
