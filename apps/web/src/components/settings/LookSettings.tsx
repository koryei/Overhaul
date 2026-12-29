import { useGT } from "gt-react";
import type { ReactNode } from "react";

import { CLASSIC_FONT } from "../../appearanceFonts";
import {
  changeInterfaceLook,
  DEFAULT_INTERFACE_LOOK,
  type InterfaceLook,
  useInterfaceLook,
} from "../../interfaceLook";
import { openLookSetup } from "../../lookSetup";
import { TraceSignal } from "../chat/TraceSignal";
import { UsageMeter } from "../chat/UsageMeter";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import { SettingResetButton, SettingsRow, SettingsSection } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";
import { useScopedSettings, useUpdateScopedSettings } from "./useScopedSettings";

type FontStyle = "terminal" | "system" | "classic";

/** The saved font names behind each style; the app's own font is the empty one. */
const FONT_STYLES: Record<FontStyle, string> = {
  terminal: "",
  system: "system-ui",
  classic: CLASSIC_FONT,
};
const FONT_STYLE_NAMES = ["terminal", "system", "classic"] as const;

function Choice<T extends string>(props: {
  readonly label: string;
  readonly className?: string;
  /** Null while something else is chosen, such as a font picked by name. */
  readonly value: T | null;
  readonly options: ReadonlyArray<readonly [value: T, label: ReactNode]>;
  readonly onChange: (value: T) => void;
}) {
  return (
    <ToggleGroup
      aria-label={props.label}
      className={props.className ?? "w-full sm:w-45"}
      value={props.value === null ? [] : [props.value]}
      onValueChange={([next]) => {
        const option = props.options.find(([value]) => value === next);
        if (option) props.onChange(option[0]);
      }}
    >
      {props.options.map(([value, label]) => (
        <ToggleGroupItem key={value} value={value} className="flex-1">
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** How the app's frame, marks and font look. All but the font are this device's own. */
export function LookSettings() {
  const gt = useGT();
  const setting = useSearchableSetting();
  const look = useInterfaceLook();
  const { fontFamilySans, fontFamilyCode } = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  const fontStyle =
    FONT_STYLE_NAMES.find((style) => FONT_STYLES[style] === fontFamilySans.trim()) ?? null;
  const changeFontStyle = (style: FontStyle) =>
    updateSettings({
      fontFamilySans: FONT_STYLES[style],
      // Classic brings its own code font. The others only take that one back, never a font you chose.
      ...(style === "classic"
        ? { fontFamilyCode: CLASSIC_FONT }
        : fontFamilyCode.trim() === CLASSIC_FONT
          ? { fontFamilyCode: "" }
          : {}),
    });
  const reset = (key: keyof InterfaceLook, label: string) =>
    look[key] === DEFAULT_INTERFACE_LOOK[key] ? null : (
      <SettingResetButton
        ariaLabel={label}
        onClick={() => changeInterfaceLook({ [key]: DEFAULT_INTERFACE_LOOK[key] })}
      />
    );
  return (
    <SettingsSection id="appearance-look" title={gt`Look`}>
      <SettingsRow
        {...setting("look-setup")}
        devicePreference
        description={gt`Pick a simple, balanced or full start again.`}
        control={
          <Button size="sm" variant="outline" onClick={openLookSetup}>
            {gt`Choose again`}
          </Button>
        }
      />
      <SettingsRow
        {...setting("look-page-links")}
        devicePreference
        description={gt`Where the links to Pull requests, Issues, Usage and Settings sit.`}
        resetAction={reset("pageLinks", gt`Reset page links to default`)}
        control={
          <Choice
            label={gt`Page links`}
            value={look.pageLinks}
            options={[
              ["left", gt`Left rail`],
              ["bottom", gt`Bottom`],
            ]}
            onChange={(pageLinks) => changeInterfaceLook({ pageLinks })}
          />
        }
      />
      <SettingsRow
        {...setting("look-page-style")}
        devicePreference
        description={gt`Show the open page as a rounded card, or let it reach the window's edges.`}
        resetAction={reset("pageStyle", gt`Reset page style to default`)}
        control={
          <Choice
            label={gt`Page style`}
            value={look.pageStyle}
            options={[
              ["rounded", gt`Rounded`],
              ["flat", gt`Flat`],
            ]}
            onChange={(pageStyle) => changeInterfaceLook({ pageStyle })}
          />
        }
      />
      <SettingsRow
        {...setting("look-thread-tabs")}
        devicePreference
        description={gt`Keep the threads you open as tabs along the top.`}
        resetAction={reset("threadTabs", gt`Reset thread tabs to default`)}
        control={
          <Switch
            checked={look.threadTabs}
            onCheckedChange={(threadTabs) => changeInterfaceLook({ threadTabs })}
            aria-label={gt`Thread tabs`}
          />
        }
      />
      <SettingsRow
        {...setting("look-chief-island")}
        devicePreference
        description={gt`A small pill at the top of the page shows what your captain called Chief of staff is doing, and who needs you.`}
        resetAction={reset("chiefIsland", gt`Reset chief of staff island to default`)}
        control={
          <Switch
            checked={look.chiefIsland}
            onCheckedChange={(chiefIsland) => changeInterfaceLook({ chiefIsland })}
            aria-label={gt`Chief of staff island`}
          />
        }
      />
      <SettingsRow
        {...setting("look-activity-marks")}
        devicePreference
        description={gt`What shows beside each step the agent takes.`}
        resetAction={reset("activityMarks", gt`Reset activity marks to default`)}
        control={
          <div className="flex w-full items-center gap-3 sm:w-auto">
            <span className="flex gap-1.5 text-muted-foreground" aria-hidden>
              <TraceSignal pattern="think" live />
              <TraceSignal pattern="look" />
              <TraceSignal pattern="done" />
            </span>
            <Choice
              label={gt`Activity marks`}
              value={look.activityMarks}
              options={[
                ["dots", gt`Dots`],
                ["icons", gt`Icons`],
              ]}
              onChange={(activityMarks) => changeInterfaceLook({ activityMarks })}
            />
          </div>
        }
      />
      <SettingsRow
        {...setting("look-squares")}
        devicePreference
        description={gt`Draw usage bars, the usage chart and loading pictures in small squares. Off, they are smooth.`}
        resetAction={reset("squares", gt`Reset small squares to default`)}
        control={
          <div className="flex items-center gap-4">
            <span className="relative block h-2 w-20 rounded-full text-success" aria-hidden>
              <UsageMeter fill={60} />
            </span>
            <Switch
              checked={look.squares}
              onCheckedChange={(squares) => changeInterfaceLook({ squares })}
              aria-label={gt`Small squares`}
            />
          </div>
        }
      />
      <SettingsRow
        {...setting("look-font")}
        description={gt`JetBrains Mono, your computer's own font, or the fonts of refurnish and T3 Code. Pick any other under Typography.`}
        control={
          <Choice
            label={gt`Font style`}
            className="w-full sm:w-64"
            value={fontStyle}
            options={[
              ["terminal", gt`Terminal`],
              ["system", gt`System`],
              ["classic", gt`Classic`],
            ]}
            onChange={changeFontStyle}
          />
        }
      />
    </SettingsSection>
  );
}
