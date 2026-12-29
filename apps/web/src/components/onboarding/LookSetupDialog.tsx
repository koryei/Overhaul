import { T, useGT } from "gt-react";
import { type ReactNode, useState } from "react";

import { useClientSettings } from "../../hooks/useSettings";
import { useTheme } from "../../hooks/useTheme";
import { changeInterfaceLook, useInterfaceLook } from "../../interfaceLook";
import { cn } from "../../lib/utils";
import { finishLookSetup, LOOK_LEVELS, type LookLevel, useLookSetupDone } from "../../lookSetup";
import { useSidebarOptions } from "../captains/sidebarOptions";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Switch } from "../ui/switch";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";

const LEVELS = ["simple", "balanced", "everything"] as const;

/** A small drawing of the app at one level: rail, tabs, island and list rows. */
function LevelPicture({ level }: { readonly level: LookLevel }) {
  const { look, sidebar } = LOOK_LEVELS[level];
  const hasTiles = sidebar.captains === "large";
  const left = look.pageLinks === "left" ? 14 : 6;
  const rows = hasTiles ? [30, 40, 50] : [12, 22, 32, 42];
  return (
    <svg viewBox="0 0 120 72" aria-hidden className="w-full rounded-md bg-muted/60 text-foreground">
      <g fill="currentColor">
        {look.pageLinks === "left"
          ? [10, 18, 26].map((y) => (
              <rect key={y} x="4" y={y} width="4" height="4" rx="1" opacity=".35" />
            ))
          : null}
        {hasTiles
          ? [14, 24, 34].map((x) => (
              <rect key={x} x={x} y="12" width="7" height="7" rx="1.5" opacity=".6" />
            ))
          : null}
        {rows.map((y) => (
          <g key={y}>
            <rect x={left} y={y} width="26" height="2.5" rx="1" opacity=".5" />
            <rect x={left} y={y + 4} width="16" height="2" rx="1" opacity=".22" />
          </g>
        ))}
        <rect x="46" y="4" width="70" height="64" rx="4" opacity=".08" />
        {look.threadTabs
          ? [50, 67, 84].map((x, index) => (
              <rect
                key={x}
                x={x}
                y="7"
                width="15"
                height="5"
                rx="1.5"
                opacity={index === 0 ? 0.5 : 0.2}
              />
            ))
          : null}
        {look.chiefIsland ? (
          <rect x="101" y="6.5" width="13" height="6" rx="3" opacity=".9" />
        ) : null}
        <rect x="84" y="26" width="24" height="5" rx="2" opacity=".25" />
        <rect x="56" y="36" width="44" height="2.5" rx="1" opacity=".4" />
        <rect x="56" y="42" width="34" height="2.5" rx="1" opacity=".4" />
        <rect x="54" y="57" width="54" height="7" rx="2.5" opacity=".18" />
      </g>
    </svg>
  );
}

function Detail(props: {
  readonly title: string;
  readonly description: string;
  readonly control: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <div className="font-medium text-sm">{props.title}</div>
        <div className="text-muted-foreground text-sm">{props.description}</div>
      </div>
      {props.control}
    </div>
  );
}

/** Asked once on each device, after T3 Code's own setup: how much of Overhaul to show. */
export function LookSetupDialog() {
  const isDone = useLookSetupDone();
  // T3 Code's own setup comes first.
  const isSetUp = useClientSettings((settings) => settings.onboardingCompletedAt !== null);
  return (
    <Dialog open={isSetUp && !isDone} onOpenChange={(open) => !open && finishLookSetup()}>
      <DialogPopup className="max-w-2xl">
        <LookSetup />
      </DialogPopup>
    </Dialog>
  );
}

function LookSetup() {
  const gt = useGT();
  const look = useInterfaceLook();
  const { options, changeOptions } = useSidebarOptions();
  const { appearanceMode, setAppearanceMode } = useTheme();
  const [level, setLevel] = useState<LookLevel | null>(null);
  const [step, setStep] = useState<"level" | "details">("level");
  const names: Record<LookLevel, readonly [name: string, description: string]> = {
    simple: [gt`Simple`, gt`Your threads and the chat, with little around them.`],
    balanced: [gt`Balanced`, gt`Adds tabs, captains and quick links.`],
    everything: [gt`Everything`, gt`Adds each captain's crew and the live island.`],
  };
  const pick = (next: LookLevel) => {
    setLevel(next);
    changeInterfaceLook(LOOK_LEVELS[next].look);
    changeOptions(LOOK_LEVELS[next].sidebar);
  };

  if (step === "level") {
    return (
      <>
        <DialogHeader>
          <DialogTitle>
            <T>How much do you want to see?</T>
          </DialogTitle>
          <DialogDescription>
            <T>Pick a start. You can change every part later.</T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="grid gap-3 p-0.5 sm:grid-cols-3">
            {LEVELS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={level === option}
                onClick={() => pick(option)}
                className={cn(
                  "flex cursor-pointer flex-col gap-2 rounded-xl border p-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  level === option ? "border-primary bg-accent" : "hover:bg-accent/50",
                )}
              >
                <LevelPicture level={option} />
                <span className="font-medium text-sm">{names[option][0]}</span>
                <span className="text-muted-foreground text-sm">{names[option][1]}</span>
              </button>
            ))}
          </div>
        </DialogPanel>
        <DialogFooter>
          <Button variant="ghost-muted" className="sm:me-auto" onClick={finishLookSetup}>
            <T>Keep what I have</T>
          </Button>
          <Button disabled={level === null} onClick={() => setStep("details")}>
            <T>Next</T>
          </Button>
        </DialogFooter>
      </>
    );
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          <T>Make it yours</T>
        </DialogTitle>
        <DialogDescription>
          <T>All of this is also in Settings, under Appearance.</T>
        </DialogDescription>
      </DialogHeader>
      <DialogPanel>
        <div className="divide-y divide-border/60">
          <Detail
            title={gt`Colors`}
            description={gt`Follow your computer, or stay light or dark.`}
            control={
              <ToggleGroup
                aria-label={gt`Colors`}
                className="shrink-0"
                value={[appearanceMode]}
                onValueChange={([next]) => {
                  if (next === "system" || next === "light" || next === "dark")
                    setAppearanceMode(next);
                }}
              >
                <ToggleGroupItem value="system">{gt`System`}</ToggleGroupItem>
                <ToggleGroupItem value="light">{gt`Light`}</ToggleGroupItem>
                <ToggleGroupItem value="dark">{gt`Dark`}</ToggleGroupItem>
              </ToggleGroup>
            }
          />
          <Detail
            title={gt`Thread tabs`}
            description={gt`Keep the threads you open as tabs along the top.`}
            control={
              <Switch
                checked={look.threadTabs}
                onCheckedChange={(threadTabs) => changeInterfaceLook({ threadTabs })}
                aria-label={gt`Thread tabs`}
              />
            }
          />
          <Detail
            title={gt`Chief of staff island`}
            description={gt`See what your chief of staff is doing. Shows once you create that captain.`}
            control={
              <Switch
                checked={look.chiefIsland}
                onCheckedChange={(chiefIsland) => changeInterfaceLook({ chiefIsland })}
                aria-label={gt`Chief of staff island`}
              />
            }
          />
          <Detail
            title={gt`Moving captains`}
            description={gt`Captains blink, hop and wave while they work.`}
            control={
              <Switch
                checked={options.motion}
                onCheckedChange={(motion) => changeOptions({ motion })}
                aria-label={gt`Moving captains`}
              />
            }
          />
        </div>
      </DialogPanel>
      <DialogFooter>
        <Button variant="ghost-muted" className="sm:me-auto" onClick={() => setStep("level")}>
          <T>Back</T>
        </Button>
        <Button onClick={finishLookSetup}>
          <T>Done</T>
        </Button>
      </DialogFooter>
    </>
  );
}
