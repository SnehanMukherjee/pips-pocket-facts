import React from "react";
import { Composition } from "remotion";
import { Episode } from "./Episode";
import { episodeSchema } from "./schema";
import { episode } from "./loadEpisode";
import { VIDEO } from "./theme";
import "./fonts";

/**
 * Registers the Episode composition. The schema is passed to Remotion so the
 * props are editable and validated in Studio's right-hand panel. Duration is
 * derived from the episode's `durationSeconds`.
 */
export const RemotionRoot: React.FC = () => {
  const durationInFrames = Math.max(
    1,
    Math.round(episode.durationSeconds * VIDEO.fps),
  );

  return (
    <Composition
      id="Episode"
      component={Episode}
      durationInFrames={durationInFrames}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
      schema={episodeSchema}
      defaultProps={episode}
    />
  );
};
