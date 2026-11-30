import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageSection } from './page-section';

describe('PageSection', () => {
  it('names its region by its heading, with the lead under it', () => {
    render(
      <PageSection id="s" title="Signals" description="What each signal measured.">
        <p>body</p>
      </PageSection>,
    );
    const region = screen.getByRole('region', { name: 'Signals' });
    expect(region).toHaveTextContent('What each signal measured.');
    expect(region).toHaveTextContent('body');
  });

  it('lets a title with no space in it (a signal code) wrap, so it never scrolls a 320 px page sideways (1.4.10)', () => {
    render(
      <PageSection id="s" title="inquiry/language_country_mismatch">
        <p>body</p>
      </PageSection>,
    );
    expect(
      screen.getByRole('heading', { level: 2, name: 'inquiry/language_country_mismatch' }),
    ).toHaveClass('break-words');
  });

  it('rules its heading off with a decorative hairline, like a section of a document', () => {
    render(
      <PageSection id="s" title="Signals">
        <p>body</p>
      </PageSection>,
    );
    const heading = screen.getByRole('heading', { level: 2, name: 'Signals' });
    expect(heading).toHaveClass('font-bold');
    const rule = heading.parentElement?.querySelector('[data-decoration="rule"]');
    expect(rule).toHaveAttribute('aria-hidden', 'true');
  });
});
