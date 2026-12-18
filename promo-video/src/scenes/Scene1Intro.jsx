import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';
import { PaperBackground, PaperHeadline, PaperLayer, SceneFoldOut } from '../components/PaperComponents';

export const Scene1Intro = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Unfolding paper layers behind logo
  const layer1 = spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 14, stiffness: 110 } });
  const layer2 = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 14, stiffness: 115 } });
  const layer3 = spring({ frame: Math.max(0, frame - 16), fps, config: { damping: 13, stiffness: 125 } });

  const logoReveal = spring({ frame: Math.max(0, frame - 22), fps, config: { damping: 12, stiffness: 135 } });
  const logoFloat = Math.sin(frame * 0.06) * 7;

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <PaperBackground accentColor={THEME.orange} variant={0} />

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '120px 68px',
          gap: 64,
        }}
      >
        {/* Layered Paper-Cut Logo Stack */}
        <div
          style={{
            position: 'relative',
            width: 420,
            height: 420,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Back orange folded sheet */}
          <div
            style={{
              position: 'absolute',
              width: 370,
              height: 370,
              borderRadius: 56,
              backgroundColor: THEME.orange,
              border: `4px solid ${THEME.border}`,
              boxShadow: THEME.shadowLg,
              transform: `rotate(${interpolate(layer1, [0, 1], [-24, -10])}deg) scale(${interpolate(layer1, [0, 1], [0.4, 1])})`,
              opacity: interpolate(layer1, [0, 0.25], [0, 1], { extrapolateRight: 'clamp' }),
            }}
          />

          {/* Mid teal folded sheet */}
          <div
            style={{
              position: 'absolute',
              width: 350,
              height: 350,
              borderRadius: 52,
              backgroundColor: THEME.teal,
              border: `4px solid ${THEME.border}`,
              boxShadow: THEME.shadowMd,
              transform: `rotate(${interpolate(layer2, [0, 1], [22, 8])}deg) scale(${interpolate(layer2, [0, 1], [0.45, 1])})`,
              opacity: interpolate(layer2, [0, 0.25], [0, 1], { extrapolateRight: 'clamp' }),
            }}
          />

          {/* Front cream paper card */}
          <div
            style={{
              position: 'relative',
              width: 330,
              height: 330,
              borderRadius: 48,
              backgroundColor: THEME.paper,
              border: `4px solid ${THEME.border}`,
              boxShadow: THEME.shadowLg,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: `scale(${interpolate(layer3, [0, 1], [0.5, 1])}) translateY(${logoFloat}px)`,
              opacity: interpolate(layer3, [0, 0.25], [0, 1], { extrapolateRight: 'clamp' }),
            }}
          >
            <Img
              src={staticFile('toolnest-inside-logo.png')}
              style={{
                width: 220,
                height: 220,
                objectFit: 'contain',
                transform: `scale(${interpolate(logoReveal, [0, 1], [0.3, 1])})`,
                opacity: interpolate(logoReveal, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }),
              }}
            />
          </div>
        </div>

        {/* Headline */}
        <PaperHeadline
          badge="ToolNest"
          badgeColor={THEME.orange}
          title={
            <>
              Everything You Need.
              <br />
              <span style={{ color: THEME.orange }}>One Place.</span>
            </>
          }
          subtitle="Fast, clean browser utilities crafted for everyday work."
          delay={28}
        />

        {/* Bottom mini paper pill strip */}
        <PaperLayer
          delay={48}
          direction="up"
          bg={THEME.paperDeep}
          padding="20px 36px"
          radius={999}
          shadow={THEME.shadowSm}
          style={{ display: 'flex', alignItems: 'center', gap: 18 }}
        >
          <span style={{ width: 14, height: 14, borderRadius: 99, backgroundColor: THEME.orange, border: `2px solid ${THEME.border}` }} />
          <span style={{ fontFamily: THEME.fontBody, fontWeight: 600, fontSize: 26, color: THEME.ink }}>
            180+ Tools • 12 Categories • Browser-Based
          </span>
        </PaperLayer>
      </div>

      <SceneFoldOut duration={180} fadeFrames={10} />
    </div>
  );
};
