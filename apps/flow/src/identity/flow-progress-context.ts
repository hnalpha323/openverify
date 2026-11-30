/**
 * How the flow renderer tells the layout's header where the person is (`flowProgress`), the way it
 * reports the session's links (`flow-links.ts`). Outside the layout (an embed without the hosted
 * chrome, a test) the report goes nowhere.
 */
import { createContext } from 'react';
import type { FlowProgress } from './flow-progress';

export const ReportFlowProgressContext = createContext<(progress: FlowProgress | null) => void>(
  () => undefined,
);
