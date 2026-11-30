/**
 * The security-printing ornaments (docs/tdd/flow-visual-identity.tdd.md). Every one is decoration:
 * hidden from assistive technology, never focusable, never the only carrier of anything a person
 * needs, and drawn in the decorative accents or the theme tokens, never a fixed colour.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithFlow } from '../test-utils';
import { CompletionStamp } from './completion-stamp';
import { CornerMarks, GuillocheBand, MrzRule, Rosette } from './ornaments';
import { ProgressTiles } from './progress-tiles';
import { SpecimenCard } from './specimen-card';
import { Viewfinder } from './viewfinder';

describe('the ornaments', () => {
  it.each([
    ['guilloche-band', <GuillocheBand key="band" />],
    ['rosette', <Rosette key="rosette" />],
    ['mrz', <MrzRule key="mrz" />],
    ['corners', <CornerMarks key="corners" />],
  ])('hides the %s from assistive technology', (name, element) => {
    const { container } = render(element);

    const ornament = container.querySelector(`[data-ornament="${name}"]`);
    expect(ornament).toHaveAttribute('aria-hidden', 'true');
    expect(ornament?.querySelector('a, button, input, [tabindex]')).toBeNull();
  });

  it('draws the guilloché in the decorative accent, which follows an operator’s theme', () => {
    const { container } = render(<GuillocheBand />);

    expect(container.querySelector('[data-ornament="guilloche-band"]')).toHaveClass(
      'text-(--ov-guilloche)',
    );
    expect(container.querySelector('path')?.getAttribute('d')).toMatch(/^M0 /);
  });

  it('keeps the MRZ rule left to right, as a document prints it, in every language', () => {
    const { container } = render(<MrzRule />);

    const rule = container.querySelector('[data-ornament="mrz"]');
    expect(rule).toHaveAttribute('dir', 'ltr');
    expect(rule?.textContent).toMatch(/^I<OVF<+/);
  });
});

describe('ProgressTiles', () => {
  it('draws one tile per step, done, current and to come, and the mono count', () => {
    const { container } = render(<ProgressTiles progress={{ current: 2, total: 4 }} />);

    const tiles = [...container.querySelectorAll('[data-tile]')].map((tile) =>
      tile.getAttribute('data-tile'),
    );
    expect(tiles).toEqual(['done', 'current', 'todo', 'todo']);
    expect(container.querySelector('[data-ornament="progress"]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(screen.getByText('02/04')).toHaveAttribute('dir', 'ltr');
  });

  it('draws nothing without progress', () => {
    const { container } = render(<ProgressTiles progress={null} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('keeps only the count for a flow too long to draw as tiles', () => {
    const { container } = render(<ProgressTiles progress={{ current: 3, total: 14 }} />);

    expect(container.querySelectorAll('[data-tile]')).toHaveLength(0);
    expect(screen.getByText('03/14')).toBeInTheDocument();
  });
});

describe('SpecimenCard', () => {
  it('is an ID-1 specimen with the wordmark, a rosette and an MRZ, hidden from assistive technology', () => {
    const { container } = renderWithFlow(<SpecimenCard />);

    const card = container.querySelector('[data-ornament="specimen"]');
    expect(card).toHaveAttribute('aria-hidden', 'true');
    expect(card).toHaveClass('aspect-[85.6/53.98]');
    expect(card).toHaveTextContent('OpenVerify');
    expect(card?.querySelector('[data-ornament="rosette"]')).not.toBeNull();
    expect(card?.querySelector('[data-ornament="mrz"]')).not.toBeNull();
  });
});

describe('Viewfinder', () => {
  it('is a dark stage in both variants with the guide of its shape and corner marks', () => {
    const { container } = render(
      <Viewfinder shape="document">
        <video aria-label="Camera preview" />
      </Viewfinder>,
    );

    const stage = container.querySelector('[data-stage="document"]');
    expect(stage).toHaveClass('bg-(--ov-stage)');
    expect(stage?.querySelector('video')).not.toBeNull();
    const guide = container.querySelector('[data-guide="document"]');
    expect(guide).toHaveAttribute('aria-hidden', 'true');
    expect(guide?.querySelector('[data-ornament="corners"]')).not.toBeNull();
  });

  it('frames a face with an oval, and a licence back with its barcode band', () => {
    const { container, rerender } = render(<Viewfinder shape="face" />);

    expect(container.querySelector('[data-guide="face"] [data-frame]')).toHaveClass(
      'rounded-[50%]',
    );
    rerender(<Viewfinder shape="document" barcode />);
    expect(container.querySelector('[data-guide-band="barcode"]')).not.toBeNull();
  });
});

describe('CompletionStamp', () => {
  it('is the completion’s wording in stamp ink, hidden from assistive technology', () => {
    const { container } = render(
      <CompletionStamp label="Verification submitted" date="30 NOV 2026" />,
    );

    const stamp = container.querySelector('[data-ornament="stamp"]');
    expect(stamp).toHaveAttribute('aria-hidden', 'true');
    expect(stamp).toHaveTextContent('Verification submitted');
    expect(stamp).toHaveTextContent('30 NOV 2026');
    expect(stamp).toHaveClass('text-(--ov-stamp)');
  });

  it('lands with one motion, which a person who asked for reduced motion never sees', () => {
    const { container } = render(<CompletionStamp label="Done" date="30 NOV 2026" />);

    const stamp = container.querySelector('[data-ornament="stamp"]');
    expect(stamp?.className).toMatch(/motion-safe:animate-\[ov-stamp/);
    expect(stamp?.className).not.toMatch(/(^|\s)animate-/);
    // Fully opaque at rest and in every frame (the landing animates rotation and scale only), so
    // the words keep their contrast while axe or a person reads them.
    expect(stamp?.className).not.toMatch(/opacity-/);
  });
});
