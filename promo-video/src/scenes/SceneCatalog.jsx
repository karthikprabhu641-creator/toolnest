import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';
import {
  PaperBackground,
  PaperHeadline,
  PaperLayer,
  PaperToolCard,
  SceneFoldOut,
} from '../components/PaperComponents';
import {
  CalculatorIcon,
  CodeBracketsIcon,
  CropSlidersIcon,
  GraduationCapIcon,
  ImageFrameIcon,
  PdfPageIcon,
  TerminalIcon,
  WrenchGearIcon,
} from '../components/PaperIcons';

const ToolChipRow = ({ items, startDelay = 38, accent = THEME.orange }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'center' }}>
      {items.map((label, i) => {
        const anim = spring({
          frame: Math.max(0, frame - (startDelay + i * 3)),
          fps,
          config: { damping: 14, stiffness: 130 },
        });
        return (
          <div
            key={label}
            style={{
              backgroundColor: i % 3 === 0 ? accent : THEME.paper,
              color: i % 3 === 0 ? THEME.paper : THEME.ink,
              border: `3px solid ${THEME.border}`,
              boxShadow: THEME.shadowSm,
              borderRadius: 999,
              padding: '12px 24px',
              fontFamily: THEME.fontBody,
              fontWeight: 600,
              fontSize: 24,
              opacity: interpolate(anim, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }),
              transform: `scale(${interpolate(anim, [0, 1], [0.7, 1])})`,
            }}
          >
            {label}
          </div>
        );
      })}
    </div>
  );
};

export const SceneImageStudio = () => (
  <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
    <PaperBackground accentColor={THEME.gold} variant={2} />
    <div style={{ position: 'relative', zIndex: 2, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '100px 64px', gap: 46 }}>
      <PaperHeadline
        badge="10 Image Tools"
        badgeColor={THEME.gold}
        title={<>Studio-Grade <span style={{ color: THEME.orange }}>Image Tools.</span></>}
        subtitle="Compress, crop, convert formats, and extract palettes."
        delay={4}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 22, width: '100%' }}>
        <PaperToolCard delay={18} direction="right" accent={THEME.orange} icon={<ImageFrameIcon size={44} />} title="Compressor" tag="Reduce Size" />
        <PaperToolCard delay={24} direction="left" accent={THEME.teal} icon={<CropSlidersIcon size={44} />} title="Crop & Resize" tag="Any Aspect" />
      </div>
      <ToolChipRow
        startDelay={34}
        accent={THEME.teal}
        items={['JPG ↔ PNG ↔ WebP', 'Rotate & Flip', 'Image → Base64', 'Color Palette', 'Grayscale', 'Favicon Maker', 'Image Info']}
      />
    </div>
    <SceneFoldOut duration={180} fadeFrames={10} />
  </div>
);

export const SceneAudioVideo = () => (
  <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
    <PaperBackground accentColor={THEME.orange} variant={3} />
    <div style={{ position: 'relative', zIndex: 2, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '100px 64px', gap: 44 }}>
      <PaperHeadline
        badge="33 Media Editors"
        badgeColor={THEME.orange}
        title={<>Audio & Video <span style={{ color: THEME.teal }}>Studios.</span></>}
        subtitle="16 Audio tools + 17 Video tools running right in your browser."
        delay={4}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 22, width: '100%' }}>
        <PaperLayer delay={18} direction="unfold" bg={THEME.paper} padding="26px 24px" radius={22} shadow={THEME.shadowMd}>
          <div style={{ fontFamily: THEME.fontHeading, fontWeight: 700, fontSize: 34, color: THEME.orange, marginBottom: 12 }}>Audio (16)</div>
          <div style={{ fontFamily: THEME.fontBody, fontSize: 24, lineHeight: 1.55, color: THEME.ink }}>
            • Trim, Merge & Split<br />
            • Noise & Silence Removal<br />
            • Vocal Separator<br />
            • Speed, Pitch & Ringtone<br />
            • Voice Recorder & STT
          </div>
        </PaperLayer>
        <PaperLayer delay={26} direction="unfold" bg={THEME.paperDeep} padding="26px 24px" radius={22} shadow={THEME.shadowMd}>
          <div style={{ fontFamily: THEME.fontHeading, fontWeight: 700, fontSize: 34, color: THEME.teal, marginBottom: 12 }}>Video (17)</div>
          <div style={{ fontFamily: THEME.fontBody, fontSize: 24, lineHeight: 1.55, color: THEME.ink }}>
            • Trim, Merge & Crop<br />
            • Reels / Shorts 9:16<br />
            • Burn Subtitles & Music<br />
            • Video to GIF & Compress<br />
            • Screen Recorder
          </div>
        </PaperLayer>
      </div>
      <ToolChipRow startDelay={38} accent={THEME.orange} items={['Audio Converter', 'Extract Audio', 'Frame Grabber', 'Mute Video']} />
    </div>
    <SceneFoldOut duration={180} fadeFrames={10} />
  </div>
);

export const SceneCalcTime = () => (
  <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
    <PaperBackground accentColor={THEME.teal} variant={4} />
    <div style={{ position: 'relative', zIndex: 2, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '100px 64px', gap: 44 }}>
      <PaperHeadline
        badge="29 Calculators & Clocks"
        badgeColor={THEME.teal}
        title={<>Math, Finance & <span style={{ color: THEME.orange }}>Time Tools.</span></>}
        subtitle="17 Calculators + 12 Time & Date utilities for daily life."
        delay={4}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 22, width: '100%' }}>
        <PaperToolCard delay={18} direction="up" accent={THEME.orange} icon={<CalculatorIcon size={44} />} title="17 Calculators" tag="EMI • BMI • Scientific" />
        <PaperToolCard delay={26} direction="up" accent={THEME.gold} icon={<TerminalIcon size={44} />} title="12 Time Tools" tag="World Zones • Timer" />
      </div>
      <ToolChipRow
        startDelay={36}
        accent={THEME.orange}
        items={['Currency', 'Interest & Savings', 'Electricity Bill', 'Fuel & Mileage', 'Split Bill & Tip', 'Stopwatch', 'Work Hours', 'Business Days', 'Date Countdown']}
      />
    </div>
    <SceneFoldOut duration={180} fadeFrames={10} />
  </div>
);

export const SceneTextProdUtil = () => (
  <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
    <PaperBackground accentColor={THEME.gold} variant={1} />
    <div style={{ position: 'relative', zIndex: 2, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '100px 64px', gap: 44 }}>
      <PaperHeadline
        badge="32 Everyday Essentials"
        badgeColor={THEME.ink}
        title={<>Text, Focus & <span style={{ color: THEME.orange }}>Utilities.</span></>}
        subtitle="Encrypt text, generate invoices, scan QR, and stay productive."
        delay={4}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 22, width: '100%' }}>
        <PaperToolCard delay={18} direction="right" accent={THEME.teal} icon={<CodeBracketsIcon size={44} />} title="Text & Language" tag="13 Tools • AES • TTS" />
        <PaperToolCard delay={26} direction="left" accent={THEME.orange} icon={<WrenchGearIcon size={44} />} title="Productivity & QR" tag="19 Tools • Invoices" />
      </div>
      <ToolChipRow
        startDelay={36}
        accent={THEME.teal}
        items={['AES Encryption', 'Text to Speech', 'Morse & Binary', 'Pomodoro', 'Invoice Maker', 'Habit Tracker', 'QR & Barcode', 'Password Gen', 'Unit Converter']}
      />
    </div>
    <SceneFoldOut duration={180} fadeFrames={10} />
  </div>
);

const ALL_12_CATS = [
  { name: 'Audio', count: '16', color: THEME.orange },
  { name: 'Video', count: '17', color: THEME.teal },
  { name: 'Student', count: '13', color: THEME.gold },
  { name: 'Developer', count: '24', color: THEME.orange },
  { name: 'Image', count: '10', color: THEME.teal },
  { name: 'PDF', count: '18', color: THEME.gold },
  { name: 'Calculators', count: '17', color: THEME.orange },
  { name: 'Time & Date', count: '12', color: THEME.teal },
  { name: 'Text & Lang', count: '13', color: THEME.gold },
  { name: 'Productivity', count: '8', color: THEME.orange },
  { name: 'Utilities', count: '11', color: THEME.teal },
  { name: 'Games', count: '9', color: THEME.gold },
];

export const SceneAllCategories = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <PaperBackground accentColor={THEME.orange} variant={0} />
      <div style={{ position: 'relative', zIndex: 2, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '90px 56px', gap: 40 }}>
        <PaperHeadline
          badge="12 Categories • 180+ Tools"
          badgeColor={THEME.teal}
          title={<>Plus Classic Games & <span style={{ color: THEME.orange }}>Everything Else.</span></>}
          subtitle="Chess, Tic Tac Toe, Memory Match, Reaction Test & more."
          delay={4}
        />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16, width: '100%' }}>
          {ALL_12_CATS.map((c, idx) => {
            const pop = spring({
              frame: Math.max(0, frame - (16 + idx * 3)),
              fps,
              config: { damping: 14, stiffness: 135 },
            });
            return (
              <div
                key={c.name}
                style={{
                  backgroundColor: THEME.paper,
                  border: `3px solid ${THEME.border}`,
                  boxShadow: THEME.shadowSm,
                  borderRadius: 18,
                  padding: '18px 10px',
                  minWidth: 0,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                  opacity: interpolate(pop, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }),
                  transform: `scale(${interpolate(pop, [0, 1], [0.75, 1])})`,
                }}
              >
                <div style={{ backgroundColor: c.color, color: THEME.paper, border: `2px solid ${THEME.border}`, borderRadius: 999, padding: '4px 14px', fontFamily: THEME.fontHeading, fontWeight: 700, fontSize: 22 }}>
                  {c.count}
                </div>
                <div style={{ fontFamily: THEME.fontHeading, fontWeight: 700, fontSize: 24, color: THEME.ink, textAlign: 'center' }}>
                  {c.name}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <SceneFoldOut duration={180} fadeFrames={10} />
    </div>
  );
};
