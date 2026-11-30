import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ENVIRONMENTS } from '../testing/api-mock';
import { ConsoleHeader } from './console-header';

vi.mock('../app/actions/auth', () => ({ logout: vi.fn() }));
vi.mock('../app/actions/environment', () => ({ switchEnvironment: vi.fn() }));

const session = {
  user: { id: 'usr_01J9ZK3M5Q7R8S9T0V1W2X3Y46', email: 'operator@example.test', name: null },
  environment: ENVIRONMENTS.sandbox,
} as unknown as Parameters<typeof ConsoleHeader>[0]['session'];

describe('ConsoleHeader (security-printing identity)', () => {
  it('shows the OpenVerify wordmark as the home link, its mark hidden from assistive tech', () => {
    render(<ConsoleHeader session={session} targets={[]} />);

    const home = within(screen.getByRole('banner')).getByRole('link', {
      name: 'OpenVerify Dashboard',
    });
    expect(home).toHaveAttribute('href', '/');
    const mark = home.querySelector('[data-decoration="brand-mark"]');
    expect(mark).toHaveAttribute('aria-hidden', 'true');
  });

  it('runs a fine guilloché band and a microtext rule along the header, both decorative', () => {
    render(<ConsoleHeader session={session} targets={[]} />);

    const banner = screen.getByRole('banner');
    for (const kind of ['guilloche-band', 'microtext']) {
      expect(banner.querySelector(`[data-decoration="${kind}"]`), kind).toHaveAttribute(
        'aria-hidden',
        'true',
      );
    }
  });
});
