import type { Run, Operation } from '../storage-location.tsx';
export type LearningRun=Run;
export type LearningOperation=Operation;
export const errorText=(error:unknown)=>error instanceof Error?error.message:String(error);
