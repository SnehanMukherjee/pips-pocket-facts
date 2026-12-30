import { episodeSchema, type Episode } from "./schema";
import gpsRelativity from "../episodes/gps-relativity.json";
import honeyNeverSpoils from "../episodes/honey-never-spoils.json";
import octopusHearts from "../episodes/octopus-hearts.json";

/**
 * Registry of all episodes. Each entry becomes its own Remotion composition,
 * so you can pick any episode in Studio and render it by id:
 *
 *   npx remotion render GpsRelativity out/gps-relativity.mp4
 *
 * To add an episode: create `episodes/<name>.json`, import it here, and add a
 * row below with a PascalCase composition `id`.
 *
 * Configs are validated against the Zod schema at module load, so a malformed
 * field fails fast with a clear message instead of crashing deep in a render.
 */
export type EpisodeEntry = {
  /** Composition id used by Studio and `remotion render <id>`. */
  id: string;
  /** Default output filename (under out/) when rendering this episode. */
  outFile: string;
  /** Validated episode data. */
  data: Episode;
};

export const EPISODES: EpisodeEntry[] = [
  {
    id: "GpsRelativity",
    outFile: "gps-relativity.mp4",
    data: episodeSchema.parse(gpsRelativity),
  },
  {
    id: "HoneyNeverSpoils",
    outFile: "honey-never-spoils.mp4",
    data: episodeSchema.parse(honeyNeverSpoils),
  },
  {
    id: "OctopusHearts",
    outFile: "octopus-hearts.mp4",
    data: episodeSchema.parse(octopusHearts),
  },
];
