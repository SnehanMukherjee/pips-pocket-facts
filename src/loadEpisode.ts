import { episodeSchema, type Episode } from "./schema";
import rawConfig from "../episodes/gps-relativity.json";

/**
 * Parse and validate the episode JSON against the Zod schema. Throwing here
 * (at import time) surfaces a clear error in Studio if the config is malformed,
 * instead of a confusing runtime crash deep in a component.
 */
export function loadEpisode(): Episode {
  return episodeSchema.parse(rawConfig);
}

export const episode: Episode = loadEpisode();
