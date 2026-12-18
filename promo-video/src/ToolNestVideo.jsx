import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';
import './styles/paper.css';
import { VIDEO } from './theme';
import { Scene1Intro } from './scenes/Scene1Intro';
import { Scene2Student } from './scenes/Scene2Student';
import { Scene3PdfImage } from './scenes/Scene3PdfImage';
import { Scene4Developer } from './scenes/Scene4Developer';
import {
  SceneAllCategories,
  SceneAudioVideo,
  SceneCalcTime,
  SceneImageStudio,
  SceneTextProdUtil,
} from './scenes/SceneCatalog';
import { Scene6Closing } from './scenes/Scene6Closing';

export const ToolNestVideo = () => {
  const S = VIDEO.sceneFrames; // 180 frames = 6s per scene, 10 scenes = 60s

  return (
    <div style={{ position: 'relative', width: VIDEO.width, height: VIDEO.height, backgroundColor: '#eee9da' }}>
      <Audio src={staticFile('toolnest-audio.wav')} volume={1} />

      <Sequence from={0} durationInFrames={S}>
        <Scene1Intro />
      </Sequence>

      <Sequence from={S} durationInFrames={S}>
        <Scene2Student />
      </Sequence>

      <Sequence from={S * 2} durationInFrames={S}>
        <Scene3PdfImage />
      </Sequence>

      <Sequence from={S * 3} durationInFrames={S}>
        <SceneImageStudio />
      </Sequence>

      <Sequence from={S * 4} durationInFrames={S}>
        <SceneAudioVideo />
      </Sequence>

      <Sequence from={S * 5} durationInFrames={S}>
        <Scene4Developer />
      </Sequence>

      <Sequence from={S * 6} durationInFrames={S}>
        <SceneCalcTime />
      </Sequence>

      <Sequence from={S * 7} durationInFrames={S}>
        <SceneTextProdUtil />
      </Sequence>

      <Sequence from={S * 8} durationInFrames={S}>
        <SceneAllCategories />
      </Sequence>

      <Sequence from={S * 9} durationInFrames={S}>
        <Scene6Closing />
      </Sequence>
    </div>
  );
};
