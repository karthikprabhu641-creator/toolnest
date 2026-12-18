import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';
import { PaperBackground, PaperLayer } from '../components/PaperComponents';

export const Scene6Closing = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Four paper layers fold inward and assemble into the ToolNest logo
  const assemble = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 14, stiffness: 95 },
  });

  const logoPop = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: { damping: 12, stiffness: 130 },
  });

  const titleAnim = spring({
    frame: Math.max(0, frame - 32),
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  const tagAnim = spring({
    frame: Math.max(0, frame - 44),
    fps,
    config: { damping: 14, stiffness: 115 },
  });

  const pulse = 1 + Math.sin(frame * 0.08) * 0.018;

  const corners = [
    { x: -240, y: -240, rot: -25, bg: THEME.orange },
    { x: 240, y: -240, rot: 25, bg: THEME.teal },
    { x: -240, y: 240, rot: 20, bg: THEME.gold },
    { x: 240, y: 240, rot: -20, bg: THEME.paperDeep },
  ];

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <PaperBackground accentColor={THEME.orange} variant={5} />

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
          padding: '100px 68px',
          gap: 50,
        }}
      >
        {/* Assembling Paper-Cut Logo */}
        <div
          style={{
            position: 'relative',
            width: 380,
            height: 380,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {corners.map((c, i) => {
            const tx = interpolate(assemble, [0, 1], [c.x, (i - 1.5) * 6]);
            const ty = interpolate(assemble, [0, 1], [c.y, (i % 2 === 0 ? -6 : 6)]);
            const rot = interpolate(assemble, [0, 1], [c.rot, (i - 1.5) * 4]);
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  width: 310,
                  height: 310,
                  borderRadius: 48,
                  backgroundColor: c.bg,
                  border: `4px solid ${THEME.border}`,
                  boxShadow: THEME.shadowMd,
                  transform: `translate(${tx}px, ${ty}px) rotate(${rot}deg)`,
                }}
              />
            );
          })}

          <div
            style={{
              position: 'relative',
              zIndex: 5,
              width: 310,
              height: 310,
              borderRadius: 48,
              backgroundColor: THEME.paper,
              border: `4px solid ${THEME.border}`,
              boxShadow: THEME.shadowLg,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: `scale(${interpolate(logoPop, [0, 1], [0.4, 1]) * pulse})`,
              opacity: interpolate(logoPop, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }),
            }}
          >
            <Img
              src={staticFile('toolnest-inside-logo.png')}
              style={{ width: 210, height: 210, objectFit: 'contain' }}
            />
          </div>
        </div>

        {/* Brand Name */}
        <div
          style={{
            fontFamily: THEME.fontHeading,
            fontWeight: 700,
            fontSize: 96,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: THEME.ink,
            opacity: interpolate(titleAnim, [0, 0.35], [0, 1], { extrapolateRight: 'clamp' }),
            transform: `translateY(${interpolate(titleAnim, [0, 1], [34, 0])}px)`,
          }}
        >
          ToolNest
        </div>

        {/* Tagline Pill */}
        <PaperLayer
          delay={44}
          direction="up"
          bg={THEME.orange}
          padding="24px 44px"
          radius={999}
          shadow={THEME.shadowMd}
          style={{
            opacity: interpolate(tagAnim, [0, 0.35], [0, 1], { extrapolateRight: 'clamp' }),
          }}
        >
          <div
            style={{
              fontFamily: THEME.fontBody,
              fontWeight: 600,
              fontSize: 34,
              color: THEME.paper,
              letterSpacing: '0.01em',
              textAlign: 'center',
            }}
          >
            Your Everyday Digital Toolkit.
          </div>
        </PaperLayer>
      </div>
    </div>
  );
};
