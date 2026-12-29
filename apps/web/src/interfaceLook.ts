import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { useSyncExternalStore } from "react";

import {
  readLocalStorageValue,
  subscribeLocalStorageKey,
  writeLocalStorageValue,
} from "./hooks/useLocalStorage";

const STORAGE_KEY = "t3code:interface-look:v1";

const PageLinks = Schema.Literals(["left", "bottom"]);
const PageStyle = Schema.Literals(["rounded", "flat"]);
const ActivityMarks = Schema.Literals(["dots", "icons"]);

// Every field has a default, so a look saved by an earlier version still loads.
const InterfaceLook = Schema.Struct({
  /** The links to the app's pages: a rail left of the sidebar, or a row at its bottom. */
  pageLinks: PageLinks.pipe(Schema.withDecodingDefault(Effect.succeed("left" as const))),
  /** The open page: a rounded card, or edge to edge. */
  pageStyle: PageStyle.pipe(Schema.withDecodingDefault(Effect.succeed("rounded" as const))),
  activityMarks: ActivityMarks.pipe(Schema.withDecodingDefault(Effect.succeed("dots" as const))),
  /** The threads the user has open, as tabs along the top of the page. */
  threadTabs: Schema.Boolean.pipe(Schema.withDecodingDefault(Effect.succeed(true))),
  /** A small pill at the top of the page that shows what the chief of staff is up to. */
  chiefIsland: Schema.Boolean.pipe(Schema.withDecodingDefault(Effect.succeed(false))),
  /** Usage bars, the usage chart and pictures on their way are drawn in small squares. */
  squares: Schema.Boolean.pipe(Schema.withDecodingDefault(Effect.succeed(true))),
});
export type InterfaceLook = typeof InterfaceLook.Type;

export const DEFAULT_INTERFACE_LOOK: InterfaceLook = {
  pageLinks: "left",
  pageStyle: "rounded",
  activityMarks: "dots",
  threadTabs: true,
  chiefIsland: false,
  squares: true,
};

// Every dot mark reads the look, so one shared copy and one storage listener serve them all.
let look: InterfaceLook | null = null;
const listeners = new Set<() => void>();
let stopWatching: (() => void) | null = null;

const read = () => readLocalStorageValue(STORAGE_KEY, DEFAULT_INTERFACE_LOOK, InterfaceLook);

export function readInterfaceLook(): InterfaceLook {
  return (look ??= read());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  stopWatching ??= subscribeLocalStorageKey(STORAGE_KEY, () => {
    look = read();
    for (const listener of listeners) listener();
  });
  return () => {
    listeners.delete(onChange);
    if (listeners.size > 0) return;
    stopWatching?.();
    stopWatching = null;
    look = null;
  };
}

export function changeInterfaceLook(change: Partial<InterfaceLook>) {
  writeLocalStorageValue(
    STORAGE_KEY,
    (current) => ({ ...current, ...change }),
    DEFAULT_INTERFACE_LOOK,
    InterfaceLook,
  );
}

export function useInterfaceLook(): InterfaceLook {
  return useSyncExternalStore(subscribe, readInterfaceLook, readInterfaceLook);
}

/** Mirrors the parts that only styles need onto the page's root element, for as long as it lives. */
export function startInterfaceLook(root: HTMLElement) {
  const apply = () => {
    root.dataset.squares = readInterfaceLook().squares ? "on" : "off";
  };
  subscribe(apply);
  apply();
}
