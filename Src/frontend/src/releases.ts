import { gt, rcompare, satisfies, valid, validRange } from 'semver';
import { z } from 'zod';

const range = z
  .string()
  .min(1)
  .refine((value) => validRange(value) !== null);
const version = z.string().refine((value) => valid(value) !== null);
const release = z.object({
  version,
  panel: range,
  core: range,
  changelog: z.string().min(1),
  url: z
    .string()
    .url()
    .refine((url) => url.startsWith('https://')),
});
export const feedSchema = z.object({ packages: z.record(z.string(), z.array(release)) });
export type Release = z.infer<typeof release>;
export function available(releases: Release[], installed: string, panel: string, core: string) {
  if (!valid(installed) || !valid(panel) || !valid(core)) return undefined;
  return releases
    .filter((r) => gt(r.version, installed) && satisfies(panel, r.panel) && satisfies(core, r.core))
    .sort((a, b) => rcompare(a.version, b.version))[0];
}
