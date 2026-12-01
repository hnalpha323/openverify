# @xyflow/react 12.12.0 to 13.0.1 (Dependabot #31)

@xyflow/react 13.0.1 and @xyflow/system 1.0.0 were published 2026-11-16, so `minimumReleaseAge` (14 days) accepts them. Both are MIT, unchanged. 13 moves zustand to ^5 (5.1.0, MIT) and adds `react-compiler-runtime` 1.0.0 (MIT, Meta); `THIRD_PARTY_LICENSES.md` records all four.

## RED

13 hands `onNodesChange` a `NodeChangeset` (a class with `toArray()`, `getByType()`, `applyTo()` and an iterator) instead of a `NodeChange[]`. The `node` and `e2e` jobs failed on the dashboard typecheck and the `next build`:

```text
src/components/graph-editor/graph-canvas.tsx(242,9): error TS2322: Type '(changes: NodeChange<GraphNodeType>[]) => void' is not assignable to type 'OnNodesChange<GraphNodeType>'.
  Type 'NodeChangeset<GraphNodeType>' is missing the following properties from type 'NodeChange<GraphNodeType>[]': length, pop, push, concat, and 34 more.
```

## GREEN

`graph-canvas.tsx` takes the `NodeChangeset` and passes `changes.toArray()` to `graphChangesOf`, which keeps its list contract and its tests.

```text
$ npx tsc --noEmit -p apps/dashboard        # clean
$ pnpm --filter @openverify/dashboard exec vitest run src/components/graph-editor
 Test Files  6 passed (6)
      Tests  19 passed (19)
```

The e2e job's workflow editor specs (drag, select, connect) cover the canvas end to end.
