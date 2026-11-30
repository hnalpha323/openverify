import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';
import type { SupportedLanguage } from '../i18n/languages';
import { FlowLanguagesContext } from './flow-languages';
import {
  FLOW_LINK_NAMES,
  FlowLinksContext,
  NO_FLOW_LINKS,
  ReportFlowLinksContext,
  sameFlowLinks,
  type FlowLinkName,
  type FlowLinks,
} from './flow-links';
import type { FlowProgress } from '../identity/flow-progress';
import { ReportFlowProgressContext } from '../identity/flow-progress-context';
import { GuillocheBand, MrzRule } from '../identity/ornaments';
import { ProgressTiles } from '../identity/progress-tiles';
import { ThemeBranding } from '../theme/branding';
import { LanguageSelect } from './language-select';

/** C162.3: each link's copy key (`COPY_KEYS`), which the operator may word. */
const LINK_COPY_KEYS = {
  'help-url': 'screen.helpLink',
  'privacy-url': 'screen.privacyLink',
} as const satisfies Readonly<Record<FlowLinkName, string>>;

/**
 * Page chrome for every step. Spacing uses logical properties (`ps-*`, `ms-*`,
 * `text-start`) only, so the layout mirrors itself when `<html dir="rtl">`.
 *
 * C161.2, C162.3 (Workflow 9A; WCAG 3.2.6): the language selector sits in one fixed slot after
 * every step's content, the same place on every screen, offering only the version's enabled locales
 * once the session names them. C162.3 (Workflow 9B, api-flow-carry): the same slot shows the
 * version's help and privacy links once a session names them (`https:` only), each opened in a new
 * browsing context with `rel="noopener noreferrer"`; the screens' `link` buttons read them too.
 *
 * The security-printing identity: each screen is a page of a travel document. The header sets the
 * wordmark (or the operator's logo) over a guilloché band, with the tile progress the renderer
 * reports (`ReportFlowProgressContext`); one content column follows; an MRZ rule closes the page.
 * Every ornament is `aria-hidden`.
 */
export function FlowLayout() {
  const { t, i18n } = useTranslation();
  // C160.6: a logo's alt text is an operator copy key; one with no text reads as the flow's name.
  const logoText = useCallback(
    (key: string): string => {
      const text: unknown = i18n.getResource(
        i18n.resolvedLanguage ?? i18n.language,
        'translation',
        key,
      );
      return typeof text === 'string' && text !== '' ? text : t('app.name');
    },
    [i18n, t],
  );
  const [available, setAvailable] = useState<readonly SupportedLanguage[] | null>(null);
  const [links, setLinks] = useState<FlowLinks>(NO_FLOW_LINKS);
  const reportLinks = useCallback((next: FlowLinks) => {
    setLinks((current) => (sameFlowLinks(current, next) ? current : next));
  }, []);
  const [progress, setProgress] = useState<FlowProgress | null>(null);
  const reportProgress = useCallback((next: FlowProgress | null) => {
    setProgress((current) =>
      current?.current === next?.current && current?.total === next?.total ? current : next,
    );
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="relative isolate overflow-hidden border-b border-line bg-surface">
        <GuillocheBand className="absolute inset-0 -z-10 size-full opacity-30" />
        <div className="mx-auto flex w-full max-w-xl flex-col gap-2.5 px-4 pt-3 pb-3">
          <div className="flex min-h-10 items-center justify-between gap-4">
            <ThemeBranding fallback={t('app.name')} translate={logoText} />
          </div>
          <ProgressTiles progress={progress} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-6 pb-10 text-start">
        <FlowLanguagesContext value={setAvailable}>
          <ReportFlowLinksContext value={reportLinks}>
            <FlowLinksContext value={links}>
              <ReportFlowProgressContext value={reportProgress}>
                <Outlet />
              </ReportFlowProgressContext>
            </FlowLinksContext>
          </ReportFlowLinksContext>
        </FlowLanguagesContext>
      </main>
      <footer className="border-t border-line bg-surface" data-slot="help">
        <div className="mx-auto flex w-full max-w-xl flex-wrap items-center justify-end gap-x-5 gap-y-2 px-4 py-3">
          {FLOW_LINK_NAMES.map((name) => {
            const url = links[name];
            return url === undefined ? null : (
              <a
                key={name}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline decoration-1 underline-offset-4 hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {t(LINK_COPY_KEYS[name])}
              </a>
            );
          })}
          <LanguageSelect {...(available === null ? {} : { available })} />
        </div>
        <div className="mx-auto w-full max-w-xl border-t border-dashed border-line px-4 pt-2.5 pb-3">
          <MrzRule />
        </div>
      </footer>
    </div>
  );
}
