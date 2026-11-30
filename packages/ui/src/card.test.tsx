import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Card } from './card';

describe('Card', () => {
  it('is a region named by its title heading', () => {
    render(
      <Card title="Biometric consent">
        <p>Body</p>
      </Card>,
    );

    const region = screen.getByRole('region', { name: 'Biometric consent' });
    expect(region).toContainElement(screen.getByText('Body'));
    expect(screen.getByRole('heading', { level: 2, name: 'Biometric consent' })).toBeVisible();
  });

  it('lets screens choose the heading level', () => {
    render(<Card title="Sign in" headingLevel={1} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  });

  it('renders a plain container without a title', () => {
    const { container } = render(
      <Card className="mt-4">
        <p>Body</p>
      </Card>,
    );

    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass('mt-4');
  });

  // The security-printing identity: a sheet of paper with a hairline edge, squarer corners and no
  // drop shadow; a page title is a heavy headline, a section title an uppercase micro-label.
  it('is a hairline sheet with square-ish corners and no shadow', () => {
    const { container } = render(<Card title="Section">Body</Card>);

    const card = container.firstElementChild;
    expect(card).toHaveClass('rounded-md', 'border-line', 'bg-surface');
    expect(card?.className).not.toMatch(/shadow/);
  });

  it('draws a page title as a heavy headline and a section title as a micro-label', () => {
    render(
      <>
        <Card title="Photograph your ID" headingLevel={1} />
        <Card title="Front of your ID" headingLevel={2} />
      </>,
    );

    const page = screen.getByRole('heading', { level: 1 });
    const section = screen.getByRole('heading', { level: 2 });
    expect(page).toHaveClass('font-extrabold');
    expect(page).not.toHaveClass('uppercase');
    expect(section).toHaveClass('uppercase', 'text-ink-muted');
  });
});
