import type { ScopedThreadRef } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { type M, msg } from "gt-react";

import { toastManager } from "./components/ui/toast";
import { useOwnerWindow } from "./lib/ownerWindow";
import {
  closeThreadPopout,
  openThreadListWindow,
  openThreadPopout,
  threadPopoutsSupported,
  useThreadPopoutStore,
} from "./threadPopoutStore";
import { buildThreadRouteParams } from "./threadRoutes";

/** Opens the thread in its own window. A failure leaves the thread where it is and says so. */
export function popOutThread(threadRef: ScopedThreadRef, m: M): void {
  const reportFailure = (error?: unknown) => {
    toastManager.add({
      type: "error",
      title: m(msg("Could not open the thread window")),
      ...(error instanceof Error ? { description: error.message } : {}),
    });
  };
  void openThreadPopout(threadRef, () => import("./components/threadPopoutChat")).then((opened) => {
    if (!opened) reportFailure();
  }, reportFailure);
}

/**
 * Opens one more window to work in, next to the ones that are open. A browser cannot keep a window
 * drawn by this page running, so there it is a second copy of the app, like another tab.
 */
export function openNewWindow(m: M): void {
  const reportFailure = (error?: unknown) => {
    toastManager.add({
      type: "error",
      title: m(msg("Could not open a new window")),
      ...(error instanceof Error ? { description: error.message } : {}),
    });
  };
  if (!threadPopoutsSupported) {
    if (window.open("/", "_blank", "popup,width=1280,height=860") === null) reportFailure();
    return;
  }
  void openThreadListWindow(() => import("./components/threadPopoutChat")).then((opened) => {
    if (!opened) reportFailure();
  }, reportFailure);
}

/**
 * For the chat a thread pop-out shows: takes the thread out of the window and shows it in the
 * main window, which comes to the front. Null in the main window, which has nowhere to return to.
 */
export function useReturnToMainWindow(): (() => void) | null {
  const view = useOwnerWindow();
  // In a pop-out this is the pop-out's router, which brings the main window forward.
  const navigate = useNavigate();
  const threadRef = useThreadPopoutStore(
    (state) => state.popouts.find((popout) => popout.window === view)?.threadRef,
  );
  if (threadRef == null) return null;
  return () => {
    closeThreadPopout(threadRef);
    void navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(threadRef) });
  };
}
