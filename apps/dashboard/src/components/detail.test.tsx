import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Detail } from './detail';

describe('Detail', () => {
  it('names a value with an uppercase micro-label term', () => {
    render(
      <dl>
        <Detail term="Reference ID">ref-synthetic-001</Detail>
      </dl>,
    );

    expect(screen.getByRole('term')).toHaveTextContent('Reference ID');
    expect(screen.getByRole('term')).toHaveClass('micro-label');
    expect(screen.getByRole('definition')).toHaveTextContent('ref-synthetic-001');
  });
});
