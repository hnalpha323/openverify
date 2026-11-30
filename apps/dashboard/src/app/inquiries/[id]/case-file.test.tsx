/**
 * The inquiry page as a case file (security-printing identity): the verdict stamp and the key
 * facts head it, then what decides a review (decisions, signals, list matches, sessions), the
 * evidence, and the record (fields, tags, note), with the raw timeline last.
 */
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../../components/toasts';
import { SESSION_COOKIE } from '../../../lib/session-cookie';
import { SESSION_TOKEN } from '../../../testing/api-fixtures';
import { routeApi, type RouteApi } from '../../../testing/api-routes';
import { fakeRequest } from '../../../testing/fake-request';
import { LIFECYCLE_IDS as IDS, inquiryDocument } from '../../../testing/lifecycle-fixtures';
import { computedSignals } from '../../../testing/signals-fixtures';
import { serveDecisions } from '../../../testing/routes/workflows';
import InquiryPage from './page';

vi.mock('next/headers', () => import('../../../testing/fake-request').then((m) => m.nextHeaders));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

let api: RouteApi;

beforeEach(() => {
  fakeRequest.reset();
  fakeRequest.cookies.set(SESSION_COOKIE, SESSION_TOKEN);
  api = routeApi();
  serveDecisions(api, []);
  api.me({ permissions: ['inquiries:read', 'verifications:read'] });
  api.on(
    'GET',
    `/dashboard/inquiries/${IDS.inquiry}`,
    200,
    inquiryDocument({ status: 'needs_review', ...computedSignals() }),
  );
});

afterEach(() => {
  api.restore();
});

const show = async () => {
  render(
    <ToastProvider>
      {await InquiryPage({
        params: Promise.resolve({ id: IDS.inquiry }),
        searchParams: Promise.resolve({}),
      })}
    </ToastProvider>,
  );
};

describe('the inquiry case file', () => {
  it('is headed as a document, with the status as its verdict stamp', async () => {
    await show();

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.closest('[data-page-header]')).toHaveAttribute('data-page-header', 'case');
    const stamps = document.querySelectorAll('[data-stamp="true"]');
    expect(stamps).toHaveLength(1);
    expect(stamps[0]).toHaveTextContent('Needs review');
    expect(stamps[0]).toHaveAttribute('data-status', 'needs_review');
  });

  it('reads top-down: key facts, then signals, then the evidence, the record and the timeline last', async () => {
    await show();

    const order = [...document.querySelectorAll('section[aria-labelledby]')].map(
      (section) =>
        document.getElementById(section.getAttribute('aria-labelledby') ?? '')?.textContent,
    );
    const at = (name: string) => order.indexOf(name);
    expect(at('Details')).toBeGreaterThanOrEqual(0);
    expect(at('Details')).toBeLessThan(at('Signals'));
    expect(at('Signals')).toBeLessThan(at('Verifications'));
    expect(at('Verifications')).toBeLessThan(at('Fields'));
    expect(at('Fields')).toBeLessThan(at('Note'));
  });
});
