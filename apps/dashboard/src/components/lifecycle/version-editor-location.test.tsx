/**
 * Web signal parity (12L): the draft editor's "Collect device location" switch, bound to
 * `signal-config.collect-location` in the Signal config document.
 */
import type { ResolvedSignalConfig } from '@openverify/contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ActionResult, ActionState } from '../../lib/action-state';
import {
  LIFECYCLE_IDS as IDS,
  RESOLVED_SETTINGS,
  VERSION_CONTENT,
} from '../../testing/lifecycle-fixtures';
import { ToastProvider } from '../toasts';
import { VersionEditor } from './version-editor';

type Action = (state: ActionState, formData: FormData) => Promise<ActionResult>;

const OFF: ResolvedSignalConfig = {
  collect: 'default',
  'on-signal': 'none',
  'review-rules': [],
  'collect-location': false,
};

function renderEditor(signalConfig: ResolvedSignalConfig | undefined, action = vi.fn<Action>()) {
  render(
    <ToastProvider>
      <VersionEditor
        templateId={IDS.template}
        versionId={IDS.draft}
        flow={VERSION_CONTENT.flow}
        verificationConfig={VERSION_CONTENT['verification-config']}
        settings={RESOLVED_SETTINGS}
        signalConfig={signalConfig}
        action={action}
      />
    </ToastProvider>,
  );
  return action;
}

const toggle = () => screen.getByRole('switch', { name: 'Collect device location' });
const signalDocument = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Signal config' });
const parsed = (): unknown => JSON.parse(signalDocument().value);

describe('the "Collect device location" switch (12L)', () => {
  it('is off by default and says what it does', () => {
    renderEditor(OFF);

    expect(toggle()).not.toBeChecked();
    expect(toggle()).toHaveAccessibleDescription(
      'Asks the person to share their device location after consent. Off by default. Coordinates are stored encrypted.',
    );
  });

  it('is off for a version served without signal-config', () => {
    renderEditor(undefined);

    expect(toggle()).not.toBeChecked();
  });

  it('shows the version as served', () => {
    renderEditor({ ...OFF, 'collect-location': true });

    expect(toggle()).toBeChecked();
  });

  it('writes collect-location into the Signal config document, keeping the rest', async () => {
    renderEditor({ ...OFF, 'review-rules': [{ signal: 'inquiry/bot_score', gte: 70 }] });

    await userEvent.click(toggle());

    expect(toggle()).toBeChecked();
    expect(parsed()).toEqual({
      ...OFF,
      'review-rules': [{ signal: 'inquiry/bot_score', gte: 70 }],
      'collect-location': true,
    });

    await userEvent.click(toggle());

    expect(toggle()).not.toBeChecked();
    expect(parsed()).toMatchObject({ 'collect-location': false });
  });

  it('follows the document when it is edited by hand', () => {
    renderEditor(OFF);

    fireEvent.change(signalDocument(), { target: { value: '{ "collect-location": true }' } });

    expect(toggle()).toBeChecked();
  });

  it('is disabled while the document is not a JSON object, and says why', () => {
    renderEditor(OFF);

    fireEvent.change(signalDocument(), { target: { value: '{ "collect": ' } });

    expect(toggle()).toBeDisabled();
    expect(toggle()).toHaveAccessibleDescription(/Fix the Signal config JSON to change this/);
  });

  it('saves the switch with the draft', async () => {
    const action = renderEditor(
      OFF,
      vi.fn<Action>(() => Promise.resolve({ ok: true, data: undefined })),
    );

    await userEvent.click(toggle());
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    const sent = action.mock.calls[0]?.[1].get('signal-config');
    expect(JSON.parse(typeof sent === 'string' ? sent : '')).toMatchObject({
      'collect-location': true,
    });
  });
});
