import { Card } from '@openverify/ui';
import type { ReactNode } from 'react';
import { Rosette } from './guilloche-art';
import { Microtext } from './microtext';
import { Wordmark } from './wordmark';

/**
 * The signed-out pages (sign in, the second factor, an invitation): the wordmark over one card
 * dressed as a document, with a guilloché rosette in its corner and a microtext rule along its
 * foot. The card's title is the page's `<h1>`.
 */
export function SignInFrame({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-12">
      <Wordmark />
      <Card
        title={title}
        headingLevel={1}
        className="relative w-full max-w-sm overflow-hidden pb-0 [&>h1]:relative [&>h1]:text-2xl [&>h1]:font-extrabold [&>h1]:tracking-[-0.01em]"
      >
        <Rosette className="absolute -end-20 -top-20 size-56 text-guilloche opacity-25" />
        <div className="relative">{children}</div>
        <Microtext className="-mx-6 mt-6" />
      </Card>
    </main>
  );
}
