'use client';

import type { EnvironmentKind } from '@openverify/contracts';
import type { ActionResult, ActionState } from '../lib/action-state';
import { ProblemDisplay } from './problem-display';
import { SubmitButton } from './submit-button';
import { useFormAction } from './use-form-action';

export interface EnvironmentOption {
  readonly id: string;
  readonly kind: EnvironmentKind;
}

export interface EnvironmentSwitcherProps {
  readonly current: EnvironmentOption;
  /** The other environments the operator may enter (`switchableEnvironments`). */
  readonly targets: readonly EnvironmentOption[];
  /** `switchEnvironment` from `app/actions/environment.ts`. */
  readonly action: (state: ActionState, formData: FormData) => Promise<ActionResult>;
}

const NAMES: Record<EnvironmentKind, string> = { sandbox: 'Sandbox', production: 'Production' };

/** "Environment: <name>": a micro-label, then the name as an outlined chip. */
function CurrentEnvironment({ kind }: { readonly kind: EnvironmentKind }) {
  return (
    <p className="flex items-center gap-2 text-sm">
      <span className="micro-label">Environment:</span>{' '}
      <span
        data-environment={kind}
        className="rounded-sm border border-control px-1.5 py-0.5 font-mono text-xs font-semibold tracking-[0.08em] text-ink uppercase"
      >
        {NAMES[kind]}
      </span>
    </p>
  );
}

/** The header's environment switch (C21): `PUT /sessions/current/environment` via a server action. */
export function EnvironmentSwitcher({ current, targets, action }: EnvironmentSwitcherProps) {
  // Each button posts its environment (the submitter's name and value).
  const { pending, problem, formProps } = useFormAction(action);

  if (targets.length === 0) {
    return <CurrentEnvironment kind={current.kind} />;
  }
  return (
    <div className="flex flex-col gap-2">
      <form aria-label="Environment" {...formProps} className="flex flex-wrap items-center gap-2">
        <CurrentEnvironment kind={current.kind} />
        {targets.map((target) => (
          <SubmitButton
            key={target.id}
            variant="secondary"
            pendingLabel="Switching…"
            pending={pending}
            name="environment-id"
            value={target.id}
          >
            Switch to {target.kind}
          </SubmitButton>
        ))}
      </form>
      <ProblemDisplay problem={problem} />
    </div>
  );
}
