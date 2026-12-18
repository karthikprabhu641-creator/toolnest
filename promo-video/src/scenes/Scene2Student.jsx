import React from 'react';
import { THEME } from '../theme';
import { PaperBackground, PaperHeadline, PaperToolCard, SceneFoldOut } from '../components/PaperComponents';
import {
  CalculatorIcon,
  CompassRulerIcon,
  GraduationCapIcon,
  ResumeDocIcon,
} from '../components/PaperIcons';

export const Scene2Student = () => {
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <PaperBackground accentColor={THEME.teal} variant={1} />

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '110px 64px',
          gap: 54,
        }}
      >
        <PaperHeadline
          badge="Academic & Engineering"
          badgeColor={THEME.teal}
          title={
            <>
              Smart Tools for
              <br />
              <span style={{ color: THEME.orange }}>Students.</span>
            </>
          }
          subtitle="Calculate grades, plan attendance, and build standout resumes."
          delay={4}
        />

        {/* 2x2 Paper-Cut Student Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 24,
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          <PaperToolCard
            delay={18}
            direction="unfold"
            floatPhase={0}
            accent={THEME.orange}
            icon={<GraduationCapIcon size={44} />}
            title="SGPA & CGPA"
            tag="Grade Tracker"
          />
          <PaperToolCard
            delay={26}
            direction="unfold"
            floatPhase={1.2}
            accent={THEME.teal}
            icon={<CalculatorIcon size={44} />}
            title="Target SGPA"
            tag="Goal Planner"
          />
          <PaperToolCard
            delay={34}
            direction="unfold"
            floatPhase={2.4}
            accent={THEME.gold}
            icon={<CompassRulerIcon size={44} />}
            title="Unit Converter"
            tag="Engineering"
          />
          <PaperToolCard
            delay={42}
            direction="unfold"
            floatPhase={3.6}
            accent={THEME.orange}
            icon={<ResumeDocIcon size={44} />}
            title="Resume Builder"
            tag="Career Ready"
          />
        </div>
      </div>

      <SceneFoldOut duration={180} fadeFrames={10} />
    </div>
  );
};
