import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';
import { PaperBackground, PaperHeadline, PaperLayer, PaperToolCard, SceneFoldOut } from '../components/PaperComponents';
import { CropSlidersIcon, ImageFrameIcon, PdfPageIcon } from '../components/PaperIcons';

export const Scene3PdfImage = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Animate 3 scattered PDF sheets organizing into a neat stack
  const organize = spring({
    frame: Math.max(0, frame - 22),
    fps,
    config: { damping: 14, stiffness: 95 },
  });

  const sheets = [
    { label: 'Page 01', color: THEME.paper, initX: -150, initY: -35, initRot: -16, finalY: -22, finalRot: -3 },
    { label: 'Page 02', color: THEME.paperDeep, initX: 140, initY: 20, initRot: 14, finalY: -8, finalRot: 2 },
    { label: 'Merged.pdf', color: THEME.paper, initX: 0, initY: 60, initRot: -6, finalY: 8, finalRot: 0 },
  ];

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <PaperBackground accentColor={THEME.orange} variant={2} />

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '100px 64px',
          gap: 48,
        }}
      >
        <PaperHeadline
          badge="Documents & Media"
          badgeColor={THEME.orange}
          title={
            <>
              PDF & Image Tools
              <br />
              <span style={{ color: THEME.teal }}>Made Easy.</span>
            </>
          }
          delay={4}
        />

        {/* Animated PDF Pages Transforming into Organized Document */}
        <PaperLayer
          delay={14}
          direction="up"
          bg={THEME.paperWarm}
          padding="36px 32px"
          radius={28}
          style={{
            position: 'relative',
            height: 330,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          {sheets.map((s, idx) => {
            const x = interpolate(organize, [0, 1], [s.initX, 0]);
            const y = interpolate(organize, [0, 1], [s.initY, s.finalY]);
            const rot = interpolate(organize, [0, 1], [s.initRot, s.finalRot]);
            return (
              <div
                key={s.label}
                style={{
                  position: 'absolute',
                  width: 420,
                  height: 210,
                  backgroundColor: s.color,
                  border: `3.5px solid ${THEME.border}`,
                  borderRadius: 20,
                  boxShadow: THEME.shadowMd,
                  padding: '22px 26px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                  transform: `translate(${x}px, ${y}px) rotate(${rot}deg)`,
                  zIndex: idx + 1,
                }}
              >
                <div
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: 16,
                    backgroundColor: idx === 2 ? THEME.orange : THEME.paperDeep,
                    border: `3px solid ${THEME.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <PdfPageIcon size={40} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  <div style={{ fontFamily: THEME.fontHeading, fontWeight: 700, fontSize: 30, color: THEME.ink }}>
                    {s.label}
                  </div>
                  <div style={{ height: 10, width: '85%', borderRadius: 6, backgroundColor: THEME.borderSoft }} />
                  <div style={{ height: 10, width: '60%', borderRadius: 6, backgroundColor: THEME.borderSoft }} />
                </div>
              </div>
            );
          })}
        </PaperLayer>

        {/* Image Processing Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 24, width: '100%' }}>
          <PaperToolCard
            delay={34}
            direction="right"
            floatPhase={0.5}
            accent={THEME.teal}
            icon={<ImageFrameIcon size={44} />}
            title="Image Compress"
            tag="Lossless & Fast"
          />
          <PaperToolCard
            delay={42}
            direction="left"
            floatPhase={1.8}
            accent={THEME.gold}
            icon={<CropSlidersIcon size={44} />}
            title="Resize & Crop"
            tag="Convert Formats"
          />
        </div>
      </div>

      <SceneFoldOut duration={180} fadeFrames={10} />
    </div>
  );
};
