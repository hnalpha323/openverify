/**
 * Workflow 12L (web signal parity): the "Share your location" screen, shown after consent when
 * the session reports `signals.location: true` (a template opt-in, `collect-location`).
 *
 * It says why (the device's location is compared with the network's), shows `notice.location`,
 * and asks only from the person's tap: the browser's location prompt and, on iOS, the motion
 * permission in the same gesture. While the request runs it shows its live state (waiting for
 * permission, then locating with the accuracy so far), then located ±N m, or why not with a retry.
 * It never blocks the inquiry: "Continue without location" is there until a location is shared.
 * The person's last result goes to `onDone` once, when they leave (`null` when nothing finished).
 */
import type { FlowLocationSignals } from '@openverify/contracts';
import { Alert, Button, Card } from '@openverify/ui';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFlowEnvironment } from '../flow/flow-environment';
import { iconDirectionClass } from '../i18n/icon-direction';
import { useIsolatedT } from '../i18n/bidi';
import { useIntlLocale } from '../session/use-intl-locale';
import type { LocationProgress, LocationRequest } from '../signals/location';
import type { MotionPermission } from '../signals/motion-permission';

export interface LocationStepProps {
  /** The person leaves the screen, with the last result (`null` when none finished). */
  readonly onDone: (result: FlowLocationSignals | null) => void;
  /** The tap's answer to the motion permission (asked in the same gesture, iOS only). */
  readonly onMotionPermission?: (permission: MotionPermission) => void;
}

type LocationState =
  | { readonly status: 'idle' }
  | { readonly status: 'running'; readonly progress: LocationProgress | null }
  | { readonly status: 'done'; readonly result: FlowLocationSignals };

/** Why no location came, by outcome (a fix shows its accuracy instead). */
const FAILURE_KEYS = {
  fix: 'location.unavailable',
  denied: 'location.denied',
  unavailable: 'location.unavailable',
  timeout: 'location.timeout',
  unsupported: 'location.unsupported',
} as const;

/** A location pin, drawn in the theme's primary colour. */
function LocationIcon() {
  return (
    <svg
      data-icon="location-pin"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      className={`h-7 w-7 ${iconDirectionClass('location-pin')}`.trim()}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

export function LocationStep({ onDone, onMotionPermission }: LocationStepProps) {
  const { t } = useTranslation();
  const isolated = useIsolatedT();
  const locale = useIntlLocale();
  const { requestLocation, requestMotionPermission } = useFlowEnvironment();
  const [state, setState] = useState<LocationState>({ status: 'idle' });
  const request = useRef<LocationRequest | null>(null);
  const attempt = useRef(0);
  const noticeId = useId();

  useEffect(
    () => () => {
      request.current?.cancel();
    },
    [],
  );

  const meters = (value: number) =>
    `±${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)}`;

  const share = () => {
    attempt.current += 1;
    const current = attempt.current;
    // Inside the tap: iOS asks for motion only from a user gesture.
    void requestMotionPermission().then(
      (permission) => onMotionPermission?.(permission),
      () => undefined,
    );
    setState({ status: 'running', progress: null });
    void Promise.resolve(
      requestLocation({
        onProgress: (progress) => {
          if (attempt.current === current) {
            setState({ status: 'running', progress });
          }
        },
      }),
    ).then(
      (started) => {
        if (attempt.current !== current) {
          started.cancel();
          return;
        }
        request.current = started;
        void started.result.then((result) => {
          if (attempt.current === current) {
            request.current = null;
            setState({ status: 'done', result });
          }
        });
      },
      () => {
        if (attempt.current === current) {
          setState({
            status: 'done',
            result: { outcome: 'unsupported', readings: [], 'prompt-seconds': null },
          });
        }
      },
    );
  };

  const leave = () => {
    attempt.current += 1;
    request.current?.cancel();
    request.current = null;
    onDone(state.status === 'done' ? state.result : null);
  };

  const running = state.status === 'running';
  const result = state.status === 'done' ? state.result : null;
  const located = result?.outcome === 'fix';
  const best =
    result === null
      ? null
      : Math.min(...result.readings.map((reading) => reading['accuracy-meters']));

  let status = null;
  if (running) {
    const progress = state.progress;
    let text;
    if (progress?.phase === 'waiting-permission') {
      text = t('location.waiting');
    } else if (progress?.phase === 'locating' && progress.accuracyMeters !== null) {
      text = isolated('location.locating-accuracy', { meters: meters(progress.accuracyMeters) });
    } else {
      text = t('location.locating');
    }
    status = (
      <Alert tone="info" aria-busy="true">
        {text}
      </Alert>
    );
  } else if (located && best !== null) {
    status = <Alert tone="success">{isolated('location.located', { meters: meters(best) })}</Alert>;
  } else if (result !== null) {
    status = <Alert tone="warning">{t(FAILURE_KEYS[result.outcome])}</Alert>;
  }

  const canRetry = result !== null && !located && result.outcome !== 'unsupported';

  return (
    <Card title={t('location.title')} headingLevel={1}>
      <div className="flex flex-col gap-6" data-location-state={state.status}>
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-sm border border-line bg-canvas text-primary">
            <LocationIcon />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-ink">{t('location.intro')}</p>
            <p className="text-sm text-ink-muted">{t('location.optional')}</p>
          </div>
        </div>
        <section
          aria-labelledby={noticeId}
          className="rounded-md border border-line bg-canvas p-4 text-sm text-ink-muted"
        >
          <h2 id={noticeId} className="mb-2 text-xs font-bold tracking-[0.12em] text-ink uppercase">
            {t('location.notice-title')}
          </h2>
          <p>{t('notice.location')}</p>
        </section>
        {status}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {!located && (
            <Button variant="secondary" onClick={leave}>
              {t('location.skip')}
            </Button>
          )}
          {located ? (
            <Button onClick={leave}>{t('location.continue')}</Button>
          ) : (
            (result === null || canRetry) && (
              <Button disabled={running} onClick={share}>
                {result === null ? t('location.share') : t('location.retry')}
              </Button>
            )
          )}
        </div>
      </div>
    </Card>
  );
}
