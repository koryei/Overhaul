import { useAtomValue } from "@effect/atom-react";
import { scopeProjectRef, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ScopedProjectRef } from "@t3tools/contracts";
import { T, useGT } from "gt-react";
import { useEffect, type ReactNode } from "react";

import { PanelLeftCloseIcon, PanelLeftIcon, SquarePenIcon } from "~/classicIcons";
import { useComposerDraftStore } from "../composerDraftStore";
import { useHandleNewThread } from "../hooks/useHandleNewThread";
import { useNowMinute } from "../hooks/useNowMinute";
import { useStableCallback } from "../hooks/useStableCallback";
import { isRichTextBoldShortcut, shortcutLabelForCommand } from "../keybindings";
import { cn } from "../lib/utils";
import { registerCommands } from "../shortcuts/dispatcher";
import { useProjects, useQuietThreadShell, useVisibleThreadShells } from "../state/entities";
import { primaryServerKeybindingsAtom } from "../state/server";
import { showThreadInPopout, togglePopoutList, type ThreadPopout } from "../threadPopoutStore";
import { PresenceBadge } from "./captains/CaptainCard";
import { useLastVisited } from "./captains/CaptainSidebar";
import {
  activityOf,
  openThreads,
  partitionSidebar,
  sortThreads,
  threadKeyOf,
  threadPresence,
} from "./captains/captains.logic";
import { PixelAvatar } from "./captains/PixelAvatar";
import { ProjectFavicon } from "./ProjectFavicon";
import { RelativeTimeLabel, sidebarRowActive, sidebarRowIdle } from "./sidebar/SidebarThreadRow";
import { Button } from "./ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "./ui/empty";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "./ui/menu";
import { SharedTooltipTrigger } from "./ui/shared-tooltip";
import { WorkspacePageHeader } from "./WorkspacePageHeader";

/** Starts a thread in this window, and never moves the main one. */
function useNewThreadInWindow(popout: ThreadPopout) {
  // The window's own router, so the new draft opens here.
  const { handleNewThread, defaultProjectRef } = useHandleNewThread();
  const shell = useQuietThreadShell(popout.threadRef);
  const draft = useComposerDraftStore((store) =>
    popout.draftId === null ? null : store.getDraftSession(popout.draftId),
  );
  const shown = shell ?? draft;
  const currentProjectRef = shown
    ? scopeProjectRef(shown.environmentId, shown.projectId)
    : defaultProjectRef;
  const start = async (projectRef: ScopedProjectRef) => {
    const opened = await handleNewThread(projectRef);
    if (opened === null) return;
    // The handler does not navigate to a draft that the main window already shows.
    showThreadInPopout(popout.name, {
      threadRef: scopeThreadRef(projectRef.environmentId, opened.threadId),
      draftId: opened.draftId,
    });
  };
  return { currentProjectRef, start };
}

function ThreadRow(props: {
  readonly icon: ReactNode;
  readonly thread: EnvironmentThreadShell;
  readonly projectTitle: string | undefined;
  readonly lastVisitedAt: string | undefined;
  readonly isActive: boolean;
  readonly onOpen: () => void;
}) {
  const { thread, isActive } = props;
  return (
    <button
      type="button"
      aria-current={isActive ? "page" : undefined}
      onClick={props.onOpen}
      className={cn(
        "flex w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        isActive ? sidebarRowActive : sidebarRowIdle,
      )}
    >
      <span className="flex w-5.25 shrink-0 justify-center">{props.icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-inbox-title" dir="auto">
          {thread.title}
        </span>
        <span className="block truncate text-inbox-detail text-sidebar-muted-foreground" dir="auto">
          {props.projectTitle}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5 text-inbox-detail text-sidebar-muted-foreground tabular-nums">
        <RelativeTimeLabel timestamp={activityOf(thread)} />
        <span className="flex h-4 items-center">
          <PresenceBadge presence={threadPresence(thread, props.lastVisitedAt)} />
        </span>
      </span>
    </button>
  );
}

function ListHeading({ children }: { readonly children: ReactNode }) {
  return (
    <h2 className="px-2 pt-3 pb-1 font-medium text-sidebar-muted-foreground text-xs">{children}</h2>
  );
}

/** The keys a window runs itself, and the button that shows or hides its list. */
export function WindowCommands({ popout }: { readonly popout: ThreadPopout }) {
  const gt = useGT();
  const { name, isListOpen, threadRef, window: view } = popout;
  const { currentProjectRef, start } = useNewThreadInWindow(popout);
  const shortcut = shortcutLabelForCommand(
    useAtomValue(primaryServerKeybindingsAtom),
    "sidebar.toggle",
  );
  const label = shortcut ? gt`Toggle main sidebar (${{ shortcut }})` : gt`Toggle main sidebar`;

  const startHere = useStableCallback((event: KeyboardEvent) => {
    if (currentProjectRef === null) return false;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) void start(currentProjectRef);
  });
  const toggleList = useStableCallback((event: KeyboardEvent) => {
    // The composer bolds selected text with the same keys.
    if (isRichTextBoldShortcut(event, view.getSelection())) return false;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat && threadRef !== null) togglePopoutList(name);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- registers this window's keys with the shortcut dispatcher
  useEffect(() => {
    const stopNewThread = registerCommands(
      { "chat.new": startHere, "chat.newLocal": startHere },
      { view },
    );
    // Capture phase, so the key also leaves the terminal and the composer.
    const stopToggle = registerCommands({ "sidebar.toggle": toggleList }, { view, capture: true });
    return () => {
      stopNewThread();
      stopToggle();
    };
  }, [view, startHere, toggleList]);

  // Without a thread there is only the list, so there is nothing to hide it for.
  if (threadRef === null) return null;
  return (
    <div className="absolute top-0 left-(--workspace-controls-left) z-10 flex h-(--workspace-topbar-height) items-center">
      <SharedTooltipTrigger
        render={
          <Button
            size="icon"
            variant="ghost"
            className="size-(--workspace-titlebar-control-size)! [-webkit-app-region:no-drag]"
            aria-label={gt`Toggle main sidebar`}
            aria-pressed={isListOpen}
            onClick={() => togglePopoutList(name)}
          >
            {isListOpen ? <PanelLeftCloseIcon /> : <PanelLeftIcon />}
          </Button>
        }
        label={label}
        side="bottom"
      />
    </div>
  );
}

/** The thread list of a window that is not the main one: captains first, then every open thread. */
export function WindowThreadList({ popout }: { readonly popout: ThreadPopout }) {
  const gt = useGT();
  const now = `${useNowMinute()}:00.000Z`;
  const threads = useVisibleThreadShells();
  const projects = useProjects().filter((project) => project.archivedAt == null);
  const lastVisited = useLastVisited();
  const { start } = useNewThreadInWindow(popout);

  const { captains } = partitionSidebar(threads, { now, showsInWorking: () => false });
  const captainKeys = new Set(captains.map((captain) => captain.key));
  const others = sortThreads(
    openThreads(threads, now).filter((thread) => !captainKeys.has(threadKeyOf(thread))),
    "recent",
  );
  const projectOf = (thread: EnvironmentThreadShell) =>
    projects.find(
      (project) =>
        project.environmentId === thread.environmentId && project.id === thread.projectId,
    );

  const row = (thread: EnvironmentThreadShell, icon: ReactNode) => {
    const key = threadKeyOf(thread);
    return (
      <li key={key}>
        <ThreadRow
          icon={icon}
          thread={thread}
          projectTitle={projectOf(thread)?.title}
          lastVisitedAt={lastVisited(thread)}
          isActive={popout.key === key}
          onOpen={() =>
            showThreadInPopout(popout.name, {
              threadRef: scopeThreadRef(thread.environmentId, thread.id),
              draftId: null,
            })
          }
        />
      </li>
    );
  };

  return (
    <nav
      aria-label={gt`Threads`}
      data-app-sidebar=""
      className="flex w-68 shrink-0 flex-col border-sidebar-border border-e bg-sidebar text-sidebar-foreground"
    >
      {/* macOS draws the window's own buttons over the left end of this bar. */}
      <div className="drag-region flex h-(--workspace-topbar-height) shrink-0 items-center justify-end px-2">
        <Menu>
          <MenuTrigger
            render={
              <Button
                size="icon-sm"
                variant="ghost-muted"
                aria-label={gt`New thread`}
                disabled={projects.length === 0}
              />
            }
          >
            <SquarePenIcon />
          </MenuTrigger>
          <MenuPopup align="end">
            {projects.map((project) => (
              <MenuItem
                key={`${project.environmentId}:${project.id}`}
                onClick={() => void start(scopeProjectRef(project.environmentId, project.id))}
              >
                <ProjectFavicon project={project} className="size-4" />
                <span className="truncate">{project.title}</span>
              </MenuItem>
            ))}
          </MenuPopup>
        </Menu>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {captains.length > 0 ? (
          <>
            <ListHeading>
              <T>Captains</T>
            </ListHeading>
            <ul>
              {captains.map(({ thread, look }) =>
                row(thread, <PixelAvatar look={look} className="size-5.25" />),
              )}
            </ul>
          </>
        ) : null}
        <ListHeading>{gt`Threads`}</ListHeading>
        <ul>
          {others.map((thread) => {
            const project = projectOf(thread);
            return row(
              thread,
              project ? <ProjectFavicon project={project} className="size-4" /> : null,
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

/** A window before the user picks a thread. */
export function NoThreadInWindow() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <WorkspacePageHeader electron />
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyTitle>
            <T>Choose a thread for this window</T>
          </EmptyTitle>
          <EmptyDescription>
            <T>Pick one from the list, or start a new one.</T>
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  );
}
