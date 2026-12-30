import React from "react";
import { Composition } from "remotion";
import { Episode } from "./Episode";
import { episodeSchema } from "./schema";
import { EPISODES } from "./episodes";
import { VIDEO } from "./theme";
import "./fonts";

/**
 * Registers one composition per episode in the registry. The schema is passed
 * to Remotion so each episode's props are editable and validated in Studio's
 * right-hand panel; duration is derived from the episode's `durationSeconds`.
 */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      {EPISODES.map((entry) => (
        <Composition
          key={entry.id}
          id={entry.id}
          component={Episode}
          durationInFrames={Math.max(
            1,
            Math.round(entry.data.durationSeconds * VIDEO.fps),
          )}
          fps={VIDEO.fps}
          width={VIDEO.width}
          height={VIDEO.height}
          schema={episodeSchema}
          defaultProps={entry.data}
        />
      ))}
    </>
  );
};
