import { describe, expect, it } from "vite-plus/test";

import { bundledThemeImage } from "./bundledThemes";
import { appAtomRegistry } from "./rpc/atomRegistry";
import { environmentThemeDefinitionsAtom, getThemeDefinition } from "./themePalette";

describe("bundled themes", () => {
  it("lists every shipped theme when no server publishes a theme", () => {
    const listed = appAtomRegistry.get(environmentThemeDefinitionsAtom);
    expect(listed.map(({ id, label }) => [id, label])).toEqual([
      ["moonlight", "Moonlight"],
      ["horizon", "Horizon"],
      ["horizon-planet", "Horizon Planet"],
    ]);
    for (const id of ["moonlight", "horizon-planet"]) {
      expect(getThemeDefinition(id)?.css).toContain("--theme-background-image");
      expect(bundledThemeImage(id)).toBeTruthy();
    }
  });
});
