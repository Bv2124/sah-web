import { z } from "zod";

// What the region forms (and the server actions behind them) accept. The API checks everything again – including the
// name that is already taken and the last region that is switched on – and its words are shown at the field.

export const REGION_NAME_MIN = 2;
export const REGION_NAME_MAX = 60;

/** "  North   Hills " → "North Hills", as the API tidies it, so the length is counted the same way. */
export const tidyRegionName = (value: string) => value.trim().replace(/\s+/g, " ");

const regionName = z
  .string({ error: "Enter a name for the region." })
  .transform(tidyRegionName)
  .pipe(
    z
      .string()
      .min(REGION_NAME_MIN, `Enter a name of at least ${REGION_NAME_MIN} characters.`)
      .max(REGION_NAME_MAX, `Use ${REGION_NAME_MAX} characters or fewer.`),
  );

/** Adding a region, or renaming one. */
export const regionNameSchema = z.object({ name: regionName });
export type RegionNameFormValues = z.input<typeof regionNameSchema>;
export type RegionNameValues = z.output<typeof regionNameSchema>;

export const isActiveSchema = z.boolean({ error: "Choose on or off." });

export const idSchema = z.string().min(1).max(64);
