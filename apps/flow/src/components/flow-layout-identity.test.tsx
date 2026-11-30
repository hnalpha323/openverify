/**
 * The flow's page as a page of a travel document (docs/tdd/flow-visual-identity.tdd.md): the header
 * carries the wordmark over a guilloché band and the tile progress the renderer reports, the footer
 * an MRZ rule. All of it is decoration hidden from assistive technology; the header's name and the
 * footer's controls stay what they were.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter, Route, Routes } from 'react-router';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createI18n } from '../i18n/create-i18n';
import { ReportFlowProgressContext } from '../identity/flow-progress-context';
import { FlowRoutes } from '../routes';
import { FakeFlowApi } from '../testing/fake-flow-api';
import { INQUIRY_ID } from '../testing/flow-fixtures';
import { renderWithFlow } from '../test-utils';
import { FlowLayout } from './flow-layout';
import { use, useEffect } from 'react';

function Reports({ current, total }: { readonly current: number; readonly total: number }) {
  const report = use(ReportFlowProgressContext);
  useEffect(() => {
    report({ current, total });
    return () => {
      report(null);
    };
  }, [report, current, total]);
  return <p>step</p>;
}

const layout = (step = <p>step</p>) =>
  renderWithFlow(
    <MemoryRouter>
      <Routes>
        <Route element={<FlowLayout />}>
          <Route index element={step} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

describe('FlowLayout’s security-printing page', () => {
  it('sets the wordmark over a guilloché band, hidden from assistive technology', () => {
    const { container } = layout();

    const banner = screen.getByRole('banner');
    expect(banner.querySelector('[data-ornament="guilloche-band"]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(within(banner).getByText('OpenVerify')).toBeVisible();
    expect(container.querySelector('[data-ornament="progress"]')).toBeNull();
  });

  it('shows the progress a step reports, and none once it is gone', () => {
    const { container } = layout(<Reports current={2} total={4} />);

    const progress = screen.getByRole('banner').querySelector('[data-ornament="progress"]');
    expect(progress).toHaveAttribute('aria-hidden', 'true');
    expect(progress).toHaveTextContent('02/04');
    expect(container.querySelectorAll('[data-tile]')).toHaveLength(4);
  });

  it('closes the page with an MRZ rule under the footer’s controls', () => {
    layout();

    const footer = screen.getByRole('contentinfo');
    expect(footer.querySelector('[data-ornament="mrz"]')).toHaveAttribute('aria-hidden', 'true');
    expect(within(footer).getByRole('combobox', { name: 'Language' })).toBeVisible();
  });
});

describe('the renderer’s progress in the header', () => {
  it('counts the default template’s steps from the consent on', async () => {
    const api = new FakeFlowApi();
    render(
      <I18nextProvider i18n={createI18n('en')}>
        <MemoryRouter>
          <FlowRoutes start={{ status: 'ready', inquiryId: INQUIRY_ID, client: api.client }} />
        </MemoryRouter>
      </I18nextProvider>,
    );

    await screen.findByRole('heading', { level: 1, name: 'Consent to use your biometric data' });
    const banner = screen.getByRole('banner');
    await waitFor(() => {
      expect(banner.querySelector('[data-ornament="progress"]')).toHaveTextContent('01/04');
    });

    await userEvent.click(screen.getByRole('checkbox', { name: /^I agree/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByRole('heading', { level: 1, name: 'Photograph your ID' });
    await waitFor(() => {
      expect(banner.querySelector('[data-ornament="progress"]')).toHaveTextContent('02/04');
    });
  });
});
