import { EnvironmentTheme } from "@t3tools/contracts";
import * as Schema from "effect/Schema";

import moonlight from "../../../theme/moonlight.json";
import moonlightImageUrl from "../../../theme/moonlight.png";

/**
 * Themes that ship with this interface. A server publishes theme files only to the computer it runs
 * on, so an app connected to another machine would never list them.
 */
export const BUNDLED_THEMES: ReadonlyArray<EnvironmentTheme> = [
  Schema.decodeUnknownSync(EnvironmentTheme)({ id: "moonlight", ...moonlight }),
];

const IMAGES: Readonly<Record<string, string>> = { moonlight: moonlightImageUrl };

/** The picture of a bundled theme, by theme id. */
export const bundledThemeImage = (themeId: string): string | undefined => IMAGES[themeId];
