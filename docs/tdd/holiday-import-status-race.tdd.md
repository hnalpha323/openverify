# The holiday import test waited for an empty live region

`apps/dashboard/src/components/cases/sla-forms.test.tsx`, "says how many holidays were taken and each refused row by number in words, never its value", failed once on `main` (CI run 46558048208, unit-dashboard shard 2, after #31) and passed on every PR run and 3/3 locally.

## RED

```text
FAIL  src/components/cases/sla-forms.test.tsx > the holiday import (C133.2, C142.1) > says how many holidays were taken ...
Expected element to have text content:
  Imported 2 holidays. 3 rows were refused.
Received:
```

`HolidayImportForm` renders its `role="status"` region from the start, empty until the action returns (a live region has to exist before its text for screen readers to announce it). `findByRole('status', { name: 'Import result' })` therefore resolves at once, and the text assertion ran before the result was rendered whenever the runner was slow.

## GREEN

The test waits for the region's text with `waitFor`; the component is unchanged.

```text
$ pnpm --filter @openverify/dashboard exec vitest run src/components/cases/sla-forms.test.tsx
      Tests  1 passed (1)
```
