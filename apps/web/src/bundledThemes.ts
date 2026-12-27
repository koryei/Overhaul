import { EnvironmentTheme } from "@t3tools/contracts";
import * as Schema from "effect/Schema";

import horizonPlanet from "../../../theme/horizon-planet.json";
import horizonPlanetImageUrl from "../../../theme/horizon-planet.png";
import horizon from "../../../theme/horizon.json";
import moonlight from "../../../theme/moonlight.json";
import moonlightImageUrl from "../../../theme/moonlight.png";

const decodeTheme = Schema.decodeUnknownSync(EnvironmentTheme);

/**
 * Themes that ship with this interface. A server publishes theme files only to the computer it runs
 * on, so an app connected to another machine would never list them.
 */
export const BUNDLED_THEMES: ReadonlyArray<EnvironmentTheme> = [
  decodeTheme({ id: "moonlight", ...moonlight }),
  decodeTheme({ id: "horizon", ...horizon }),
  // The same colors with a picture behind the chat, so its file only holds what it adds.
  decodeTheme({
    id: "horizon-planet",
    ...horizon,
    ...horizonPlanet,
    css: horizon.css + horizonPlanet.css,
  }),
];

const IMAGES: Readonly<Record<string, string>> = {
  moonlight: moonlightImageUrl,
  "horizon-planet": horizonPlanetImageUrl,
};

/** The picture of a bundled theme, by theme id. */
export const bundledThemeImage = (themeId: string): string | undefined => IMAGES[themeId];
