import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';
import { PaperBackground, PaperHeadline, PaperLayer, PaperToolCard, SceneFoldOut } from '../components/PaperComponents';
import { CalculatorIcon, CodeBracketsIcon, TerminalIcon } from '../components/PaperIcons';

export const Scene4Developer = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const symbolFloat1 = Math.sin(frame * 0.08) * 10;
  const symbolFloat2 = Math.cos(frame * 0.07) * 10;

  const badgePop = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: { damping: 12, stiffness: 140 },
  });

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <PaperBackground accentColor={THEME.teal} variant={3} />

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
          gap: 46,
        }}
      >
        <PaperHeadline
          badge="Code & Technical"
          badgeColor={THEME.ink}
          title={
            <>
              Powerful Tools for
              <br />
              <span style={{ color: THEME.orange }}>Developers.</span>
            </>
          }
          delay={4}
        />

        {/* Code Editor-Inspired Paper Card */}
        <div style={{ position: 'relative' }}>
          {/* Floating Paper-Cut Programming Symbols */}
          <div
            style={{
              position: 'absolute',
              top: -32,
              right: 24,
              zIndex: 4,
              backgroundColor: THEME.orange,
              color: THEME.paper,
              border: `3px solid ${THEME.border}`,
              boxShadow: THEME.shadowSm,
              borderRadius: 16,
              padding: '10px 20px',
              fontFamily: THEME.fontMono,
              fontWeight: 700,
              fontSize: 30,
              transform: `translateY(${symbolFloat1}px) rotate(6deg) scale(${interpolate(badgePop, [0, 1], [0.5, 1])})`,
            }}
          >
            {'</>'}
          </div>

          <div
            style={{
              position: 'absolute',
              bottom: -26,
              left: 28,
              zIndex: 4,
              backgroundColor: THEME.gold,
              color: THEME.ink,
              border: `3px solid ${THEME.border}`,
              boxShadow: THEME.shadowSm,
              borderRadius: 16,
              padding: '10px 20px',
              fontFamily: THEME.fontMono,
              fontWeight: 700,
              fontSize: 28,
              transform: `translateY(${symbolFloat2}px) rotate(-5deg) scale(${interpolate(badgePop, [0, 1], [0.5, 1])})`,
            }}
          >
            {'{ JSON }'}
          </div>

          <PaperLayer delay={14} direction="unfold" bg={THEME.paper} padding={0} radius={24} style={{ overflow: 'hidden' }}>
            {/* Window Top Bar */}
            <div
              style={{
                backgroundColor: THEME.paperDeep,
                borderBottom: `3px solid ${THEME.border}`,
                padding: '16px 24px',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <span style={{ width: 16, height: 16, borderRadius: 99, backgroundColor: THEME.orange, border: `2px solid ${THEME.border}` }} />
              <span style={{ width: 16, height: 16, borderRadius: 99, backgroundColor: THEME.gold, border: `2px solid ${THEME.border}` }} />
              <span style={{ width: 16, height: 16, borderRadius: 99, backgroundColor: THEME.teal, border: `2px solid ${THEME.border}` }} />
              <span style={{ marginLeft: 12, fontFamily: THEME.fontMono, fontSize: 22, fontWeight: 700, color: THEME.text2 }}>
                dev-toolkit.json
              </span>
            </div>

            {/* Code Lines */}
            <div style={{ padding: '28px 30px', fontFamily: THEME.fontMono, fontSize: 26, lineHeight: 1.65, color: THEME.ink }}>
              <div>
                <span style={{ color: THEME.text3 }}>{'01  '}</span>
                <span style={{ color: THEME.orange, fontWeight: 700 }}>{'{'}</span>
              </div>
              <div>
                <span style={{ color: THEME.text3 }}>{'02  '}</span>
                {'  '}
                <span style={{ color: THEME.teal, fontWeight: 700 }}>"formatter"</span>: <span style={{ color: THEME.ink }}>"JSON & Base64"</span>,
              </div>
              <div>
                <span style={{ color: THEME.text3 }}>{'03  '}</span>
                {'  '}
                <span style={{ color: THEME.teal, fontWeight: 700 }}>"security"</span>: <span style={{ color: THEME.ink }}>"JWT • Hash • UUID"</span>,
              </div>
              <div>
                <span style={{ color: THEME.text3 }}>{'04  '}</span>
                {'  '}
                <span style={{ color: THEME.teal, fontWeight: 700 }}>"regex"</span>: <span style={{ color: THEME.orange, fontWeight: 700 }}>true</span>
              </div>
              <div>
                <span style={{ color: THEME.text3 }}>{'05  '}</span>
                <span style={{ color: THEME.orange, fontWeight: 700 }}>{'}'}</span>
              </div>
            </div>
          </PaperLayer>
        </div>

        {/* Technical & Calculator Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 24, width: '100%' }}>
          <PaperToolCard
            delay={34}
            direction="up"
            floatPhase={0.4}
            accent={THEME.orange}
            icon={<CodeBracketsIcon size={44} />}
            title="JSON & Regex"
            tag="Format & Test"
          />
          <PaperToolCard
            delay={42}
            direction="up"
            floatPhase={1.6}
            accent={THEME.teal}
            icon={<TerminalIcon size={44} />}
            title="JWT & Hash"
            tag="Decode & Sign"
          />
          <PaperToolCard
            delay={50}
            direction="up"
            floatPhase={2.8}
            accent={THEME.gold}
            icon={<CalculatorIcon size={44} />}
            title="Tech Calculators"
            tag="Timestamp & Color"
            style={{ gridColumn: '1 / -1' }}
          />
        </div>
      </div>

      <SceneFoldOut duration={180} fadeFrames={10} />
    </div>
  );
};
