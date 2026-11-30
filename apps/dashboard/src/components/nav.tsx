'use client';

import { cx } from '@openverify/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId } from 'react';
import { currentNavHref, type NavGroup } from './nav-items';

function Group({ group, current: currentHref }: { group: NavGroup; current: string | null }) {
  const labelId = useId();
  return (
    <div className="flex flex-col gap-1">
      <p id={labelId} className="micro-label px-3">
        {group.label}
      </p>
      <ul aria-labelledby={labelId} className="flex flex-col">
        {group.items.map((item) => {
          const current = item.href === currentHref;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? 'page' : undefined}
                className={cx(
                  'block border-s-2 py-1.5 ps-3 pe-2 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus',
                  current
                    ? 'border-primary bg-canvas font-semibold text-ink'
                    : 'border-transparent text-ink-muted hover:border-line hover:bg-canvas hover:text-ink',
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * The console's side rail (fixed beside the page on wide screens), with the current section
 * marked (`aria-current`) by an ink rule as well as its weight.
 */
export function Nav({ groups }: { readonly groups: readonly NavGroup[] }) {
  const current = currentNavHref(usePathname(), groups);
  return (
    <nav
      aria-label="Console"
      className="shrink-0 border-b border-line bg-surface md:w-56 md:border-e md:border-b-0"
    >
      <div className="flex flex-col gap-5 px-3 py-5 md:sticky md:top-0 md:max-h-dvh md:overflow-y-auto">
        {groups.map((group) => (
          <Group key={group.label} group={group} current={current} />
        ))}
      </div>
    </nav>
  );
}
