import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GuillocheBand, Rosette } from './guilloche-art';
import { Microtext, MICROTEXT_LINES } from './microtext';
import { Wordmark } from './wordmark';

describe('the decorative line-work', () => {
  it('is hidden from assistive tech and never focusable', () => {
    const { container } = render(
      <>
        <GuillocheBand />
        <Rosette />
        <Microtext />
      </>,
    );

    const decorations = container.querySelectorAll('[data-decoration]');
    expect(decorations).toHaveLength(3);
    for (const decoration of decorations) {
      expect(decoration).toHaveAttribute('aria-hidden', 'true');
      expect(decoration).not.toHaveAttribute('tabindex');
      expect(decoration).not.toHaveAttribute('style');
    }
  });

  it('draws its strokes in the current colour, so a token class decides the ink', () => {
    const { container } = render(<GuillocheBand className="text-guilloche" />);

    const svg = container.querySelector('svg');
    expect(svg).toHaveClass('text-guilloche');
    expect(svg?.querySelectorAll('path').length).toBeGreaterThan(4);
    for (const path of svg?.querySelectorAll('path') ?? []) {
      expect(path).toHaveAttribute('stroke', 'currentColor');
      expect(path).toHaveAttribute('fill', 'none');
    }
  });
});

describe('the microtext rule', () => {
  it('is two MRZ-like lines of filler, never data, and puts no text in the page', () => {
    expect(MICROTEXT_LINES).toHaveLength(2);
    for (const line of MICROTEXT_LINES) {
      expect(line).toMatch(/^[A-Z0-9<]+$/);
      expect(line).toContain('<<<');
    }
    const { container } = render(<Microtext />);
    expect(container.textContent).toBe('');
  });
});

describe('Wordmark', () => {
  it('reads as the product name, with the mark left out', () => {
    render(<Wordmark sub="Dashboard" />);

    expect(screen.getByText('OpenVerify')).toBeVisible();
    expect(screen.getByText('Dashboard')).toBeVisible();
    expect(document.body.textContent).toBe('OpenVerify Dashboard');
  });
});
