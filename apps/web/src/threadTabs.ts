import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts";
import * as Schema from "effect/Schema";

import { readThreadVisits } from "./components/recentThreads/recentThreadVisitsStore";
import { useLocalStorage, writeLocalStorageValue } from "./hooks/useLocalStorage";

const STORAGE_KEY = "t3code:thread-tabs:v1";
const ThreadTabs = Schema.Array(Schema.String);
const NO_TABS: readonly string[] = [];
export const MAX_THREAD_TABS = 8;

/**
 * Adds a tab at the end; an open one keeps its place. Past the limit, the tab left alone the
 * longest closes. `visits` lists threads from the most recent.
 */
export function withThreadTab(
  tabs: readonly string[],
  key: string,
  visits: readonly string[],
): readonly string[] {
  if (tabs.includes(key)) return tabs;
  if (tabs.length < MAX_THREAD_TABS) return [...tabs, key];
  const age = (tab: string) => {
    const index = visits.indexOf(tab);
    return index === -1 ? Number.POSITIVE_INFINITY : index;
  };
  const oldest = tabs.reduce((found, tab) => (age(tab) > age(found) ? tab : found));
  return [...tabs.filter((tab) => tab !== oldest), key];
}

const changeTabs = (change: (tabs: readonly string[]) => readonly string[]) =>
  writeLocalStorageValue(STORAGE_KEY, change, NO_TABS, ThreadTabs);

export function openThreadTab(ref: ScopedThreadRef): void {
  changeTabs((tabs) => withThreadTab(tabs, scopedThreadKey(ref), readThreadVisits()));
}

export function closeThreadTabs(keys: readonly string[]): void {
  changeTabs((tabs) => tabs.filter((tab) => !keys.includes(tab)));
}

/** The keys of the threads with a tab, in the order they were opened. */
export function useThreadTabKeys(): readonly string[] {
  return useLocalStorage(STORAGE_KEY, NO_TABS, ThreadTabs)[0];
}
