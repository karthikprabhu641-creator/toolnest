import React from 'react';
import { THEME } from '../theme';
import { PaperBackground, PaperHeadline, PaperLayer, SceneFoldOut } from '../components/PaperComponents';
import {
  CodeBracketsIcon,
  GraduationCapIcon,
  ImageFrameIcon,
  PdfPageIcon,
  WrenchGearIcon,
} from '../components/PaperIcons';

const CATEGORIES = [
  { name: 'Student Tools', count: '8+ Tools', color: THEME.orange, icon: GraduationCapIcon, dir: 'right', delay: 16 },
  { name: 'PDF Suite', count: '9+ Tools', color: THEME.teal, icon: PdfPageIcon, dir: 'left', delay: 23 },
  { name: 'Image Studio', count: '6+ Tools', color: THEME.gold, icon: ImageFrameIcon, dir: 'right', delay: 30 },
  { name: 'Developer Kit', count: '11+ Tools', color: THEME.orange, icon: CodeBracketsIcon, dir: 'left', delay: 37 },
  { name: 'Everyday Utilities', count: '12+ Tools', color: THEME.teal, icon: WrenchGearIcon, dir: 'up', delay: 44 },
];

export const Scene5AllInOne = () => {
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <PaperBackground accentColor={THEME.gold} variant={4} />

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
          gap: 44,
        }}
      >
        <PaperHeadline
          badge="All-in-One Experience"
          badgeColor={THEME.teal}
          title={
            <>
              One Platform.
              <br />
              <span style={{ color: THEME.orange }}>Endless Possibilities.</span>
            </>
          }
          delay={4}
        />

        {/* Layered Paper Composition of All Categories */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22, width: '100%' }}>
          {CATEGORIES.map((cat, idx) => {
            const IconComp = cat.icon;
            return (
              <PaperLayer
                key={cat.name}
                delay={cat.delay}
                direction={cat.dir}
                floatAmp={3}
                floatPhase={idx * 0.8}
                bg={idx % 2 === 0 ? THEME.paper : THEME.paperDeep}
                padding="22px 28px"
                radius={22}
                shadow={THEME.shadowMd}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                  <div
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 18,
                      backgroundColor: cat.color,
                      border: `3px solid ${THEME.border}`,
                      boxShadow: THEME.shadowSm,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconComp size={42} />
                  </div>
                  <div style={{ fontFamily: THEME.fontHeading, fontWeight: 700, fontSize: 34, color: THEME.ink }}>
                    {cat.name}
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: THEME.cream,
                    border: `2.5px solid ${THEME.border}`,
                    borderRadius: 999,
                    padding: '8px 20px',
                    fontFamily: THEME.fontBody,
                    fontWeight: 600,
                    fontSize: 22,
                    color: THEME.ink,
                  }}
                >
                  {cat.count}
                </div>
              </PaperLayer>
            );
          })}
        </div>
      </div>

      <SceneFoldOut duration={150} fadeFrames={10} />
    </div>
  );
};
