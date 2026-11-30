import { Button } from '@openverify/ui';
import Link from 'next/link';
import { logout } from '../app/actions/auth';
import { switchEnvironment } from '../app/actions/environment';
import type { DashboardSession, SessionEnvironment } from '../lib/api/me';
import { GuillocheBand } from './brand/guilloche-art';
import { Microtext } from './brand/microtext';
import { Wordmark } from './brand/wordmark';
import { EnvironmentSwitcher } from './environment-switcher';
import { LINK_CLASS } from './link-styles';
import { CONSOLE_COPY } from '../lib/copy/console';
import { ACCOUNT_SECURITY_PATH, NOTIFICATION_PREFERENCES_PATH } from './nav-items';

export interface ConsoleHeaderProps {
  readonly session: Pick<DashboardSession, 'user' | 'environment'>;
  /** Where the environment switcher may go (`switchableEnvironments`). */
  readonly targets: readonly SessionEnvironment[];
}

/**
 * The console's banner landmark: the wordmark, the environment switch, the operator, sign out,
 * over a fine guilloché band and a microtext rule (both decorative).
 */
export function ConsoleHeader({ session, targets }: ConsoleHeaderProps) {
  return (
    <header className="relative overflow-hidden border-b border-line bg-surface">
      <GuillocheBand className="absolute inset-y-0 end-0 h-full w-3/5 text-guilloche opacity-20" />
      <div className="relative flex flex-wrap items-center gap-x-8 gap-y-2 px-6 py-2.5">
        <Link
          href="/"
          className="rounded-sm py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <Wordmark sub="Dashboard" />
        </Link>
        <EnvironmentSwitcher
          current={session.environment}
          targets={targets}
          action={switchEnvironment}
        />
        <div className="ms-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <span className="text-ink-muted">{session.user.name ?? session.user.email}</span>
          <Link href={ACCOUNT_SECURITY_PATH} className={LINK_CLASS}>
            Security
          </Link>
          <Link href={NOTIFICATION_PREFERENCES_PATH} className={LINK_CLASS}>
            {CONSOLE_COPY.nav.notificationPreferences}
          </Link>
          <form action={logout}>
            <Button type="submit" variant="secondary">
              Sign out
            </Button>
          </form>
        </div>
      </div>
      <Microtext className="relative" />
    </header>
  );
}
