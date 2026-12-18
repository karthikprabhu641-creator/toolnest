import React from 'react';
import { Composition } from 'remotion';
import { ToolNestVideo } from './ToolNestVideo';
import { VIDEO } from './theme';

export const RemotionRoot = () => {
  return (
    <Composition
      id="ToolNestMobilePromo"
      component={ToolNestVideo}
      durationInFrames={VIDEO.durationInFrames}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
    />
  );
};
