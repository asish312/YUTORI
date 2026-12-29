// Narrow, transitional Apps Script facade. No external SDK is imported into a domain slice.
declare function owner_(): {
  getProperty(key: string): string | null;
  setProperty(key: string, value: string): void;
};
declare function locked_<T>(fn: () => T): T;
declare const Utilities: { getUuid(): string };
declare function getState(day: string | null): unknown;
declare function saveActivity(input: {
  id: string;
  activity: string;
  date: string;
  value: string | number;
  notes: string;
}): unknown;
declare function saveTask(input: { id: string; title: string; date: string }): unknown;
declare function setTaskStatus(id: string, status: 'OPEN' | 'COMPLETED', revision: string): unknown;
declare function proposeCapture(text: string, day: string): unknown;
declare function confirmOperations(ids: string[]): unknown;
declare function reconcileInbox(): unknown;

declare function rhythmEvidence_(activityId: string, end: string, days: number): unknown;

declare function voidObservation_(id: string, reason: string): unknown;
declare function listGeminiDrafts_(): unknown;
declare function approveGeminiDraft_(id: string, revision: string): unknown;
