import { parseScopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { useNavigate } from "@tanstack/react-router";
import { useGT, useMessages } from "gt-react";
import type { MouseEvent as ReactMouseEvent, ReactNode } from "react";

import { PlusIcon, XIcon } from "~/classicIcons";
import { contextMenuSourceOf } from "../contextMenuSource";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useNowMinute } from "../hooks/useNowMinute";
import { useInterfaceLook } from "../interfaceLook";
import { useOwnerWindow } from "../lib/ownerWindow";
import { readLocalApi } from "../localApi";
import { useProjects, useQuietThreadShells } from "../state/entities";
import { textDirection } from "../textDirection";
import { popOutThread } from "../threadPopoutActions";
import { threadPopoutsSupported } from "../threadPopoutStore";
import { buildThreadRouteParams } from "../threadRoutes";
import { closeThreadTabs, useThreadTabKeys } from "../threadTabs";
import { PresenceBadge } from "./captains/CaptainCard";
import { useLastVisited } from "./captains/CaptainSidebar";
import { captainLookOf, isOpen, threadKeyOf, threadPresence } from "./captains/captains.logic";
import { PixelAvatar } from "./captains/PixelAvatar";
import { ProjectFavicon } from "./ProjectFavicon";
import { Button } from "./ui/button";
import { SharedTooltipTrigger } from "./ui/shared-tooltip";

/** Tabs belong to the main window; other windows have their own list, and a phone has no room. */
export function useShowsThreadTabs(): boolean {
  const isNarrow = useMediaQuery("max-md");
  const isMainWindow = useOwnerWindow() === window;
  return useInterfaceLook().threadTabs && isMainWindow && !isNarrow;
}

const showActiveTab = (node: HTMLElement | null) =>
  node?.scrollIntoView({ block: "nearest", inline: "nearest" });

// Stops the browser's middle-click scrolling, and Linux pasting into the message.
const ignoreMiddleButton = (event: ReactMouseEvent) => {
  if (event.button === 1) event.preventDefault();
};

function CloseTabButton(props: { readonly title: string; readonly onClose: () => void }) {
  const gt = useGT();
  return (
    <button
      type="button"
      aria-label={gt`Close ${{ title: props.title }}`}
      onClick={props.onClose}
      className="flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground opacity-0 outline-none hover:bg-foreground/10 hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring group-hover/thread-tab:opacity-100 any-pointer-coarse:opacity-100"
    >
      <XIcon aria-hidden className="size-3" />
    </button>
  );
}

/**
 * The threads the user has open, along the top of the main window. `children` is the open thread's
 * own title, which stands in its tab.
 */
export function ThreadTabs(props: {
  /** The open thread's key. A new thread that is not sent yet gets the last tab. */
  readonly activeKey: string;
  readonly newThreadLabel?: string | undefined;
  readonly onNewThread?: (() => void) | undefined;
  readonly children: ReactNode;
}) {
  const { activeKey } = props;
  const gt = useGT();
  const m = useMessages();
  const navigate = useNavigate();
  const now = `${useNowMinute()}:00.000Z`;
  const shells = new Map(useQuietThreadShells().map((shell) => [threadKeyOf(shell), shell]));
  const projects = useProjects();
  const lastVisited = useLastVisited();
  const savedKeys = useThreadTabKeys();

  // A finished, snoozed or archived thread leaves the tabs once it is no longer the open one.
  const openKeys = savedKeys.filter((key) => {
    const shell = shells.get(key);
    return key === activeKey || (shell && shell.archivedAt === null && isOpen(shell, now));
  });
  const keys = openKeys.includes(activeKey) ? openKeys : [...openKeys, activeKey];

  const show = (key: string) => {
    const ref = parseScopedThreadKey(key);
    if (ref === null) return Promise.resolve();
    return navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(ref) });
  };
  const close = (key: string) => {
    if (key !== activeKey) return closeThreadTabs([key]);
    const index = keys.indexOf(key);
    const neighbor = keys[index + 1] ?? keys[index - 1];
    // Leaves the thread first, or its tab would come back at the end while it is still open.
    if (neighbor !== undefined) void show(neighbor).then(() => closeThreadTabs([key]));
  };

  const openMenu = async (event: ReactMouseEvent, shell: EnvironmentThreadShell) => {
    event.preventDefault();
    // The header's own menu acts on the open thread, not on this one.
    event.stopPropagation();
    const key = threadKeyOf(shell);
    const choice = await readLocalApi()?.contextMenu.show(
      [
        ...(threadPopoutsSupported
          ? [{ id: "window" as const, label: gt`Open in new window` }]
          : []),
        { id: "close" as const, label: gt`Close` },
        { id: "others" as const, label: gt`Close others` },
      ],
      { x: event.clientX, y: event.clientY },
      contextMenuSourceOf(event),
    );
    if (choice === "window") popOutThread(scopeThreadRef(shell.environmentId, shell.id), m);
    if (choice === "close") close(key);
    if (choice === "others") {
      await show(key);
      closeThreadTabs(keys.filter((other) => other !== key));
    }
  };

  const closesWithMiddleButton = (key: string) => ({
    onMouseDown: ignoreMiddleButton,
    onAuxClick: (event: ReactMouseEvent) => {
      if (event.button === 1 && keys.length > 1) close(key);
    },
  });

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <ul
        aria-label={gt`Open threads`}
        data-drag-region-clipped-no-drag=""
        className="-ms-2 flex min-w-0 items-center gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
      >
        {keys.map((key) => {
          const shell = shells.get(key);
          if (key === activeKey) {
            return (
              <li
                key={key}
                ref={showActiveTab}
                aria-current="page"
                data-thread-tab="active"
                className="group/thread-tab flex h-7 min-w-32 max-w-64 shrink-0 items-center gap-1 rounded-lg bg-accent px-1.5 text-foreground ring-1 ring-inset ring-border/60 forced-colors:outline-1"
                {...closesWithMiddleButton(key)}
              >
                {props.children}
                {keys.length > 1 ? (
                  <CloseTabButton title={shell?.title ?? ""} onClose={() => close(key)} />
                ) : null}
              </li>
            );
          }
          if (!shell) return null;
          const look = captainLookOf(shell);
          const project = projects.find(
            ({ environmentId, id }) =>
              environmentId === shell.environmentId && id === shell.projectId,
          );
          return (
            <li
              key={key}
              data-thread-tab=""
              className="group/thread-tab relative flex h-7 min-w-24 max-w-52 shrink items-center rounded-lg text-muted-foreground hover:bg-accent/60 hover:text-foreground"
              onContextMenu={(event) => void openMenu(event, shell)}
              {...closesWithMiddleButton(key)}
            >
              <SharedTooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={() => void show(key)}
                    className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-lg ps-2 pe-1 text-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  />
                }
                label={<div dir={textDirection(shell.title)}>{shell.title}</div>}
                side="bottom"
              >
                {look ? (
                  <PixelAvatar look={look} className="size-5.25" />
                ) : project ? (
                  <ProjectFavicon project={project} className="size-4 shrink-0" />
                ) : null}
                <span className="min-w-0 truncate" dir={textDirection(shell.title)}>
                  {shell.title}
                </span>
                <PresenceBadge presence={threadPresence(shell, lastVisited(shell))} />
              </SharedTooltipTrigger>
              <span className="pe-1">
                <CloseTabButton title={shell.title} onClose={() => close(key)} />
              </span>
            </li>
          );
        })}
      </ul>
      {props.onNewThread ? (
        <SharedTooltipTrigger
          render={
            <Button
              size="icon-sm"
              variant="ghost-muted"
              className="shrink-0"
              aria-label={props.newThreadLabel}
              onClick={props.onNewThread}
            />
          }
          label={props.newThreadLabel}
          side="bottom"
        >
          <PlusIcon />
        </SharedTooltipTrigger>
      ) : null}
    </div>
  );
}
