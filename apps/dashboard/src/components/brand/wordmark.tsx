import { BrandMark } from './guilloche-art';

/**
 * The OpenVerify wordmark: the guilloché mark, the name in wide uppercase, and an optional product
 * name after a hairline. Its text reads "OpenVerify <sub>" (the case is the stylesheet's).
 */
export function Wordmark({ sub }: { readonly sub?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <BrandMark className="size-7 text-primary" />
      <span className="text-[0.9375rem] font-extrabold tracking-[0.16em] text-ink uppercase">
        OpenVerify
      </span>
      {sub !== undefined && (
        <>
          {' '}
          <span className="border-s border-line ps-2.5 text-xs font-semibold tracking-[0.1em] text-ink-muted uppercase">
            {sub}
          </span>
        </>
      )}
    </span>
  );
}
