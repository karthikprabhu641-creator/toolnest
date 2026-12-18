import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

/**
 * Animated Paper-Cut Background with layered corner cutouts and subtle grain.
 */
export const PaperBackground = ({ accentColor = THEME.orange, variant = 0 }) => {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame * 0.03) * 10;
  const drift2 = Math.cos(frame * 0.025) * 12;

  const rotA = (variant % 2 === 0 ? -12 : 10) + Math.sin(frame * 0.02) * 1.5;
  const rotB = (variant % 2 === 0 ? 14 : -14) + Math.cos(frame * 0.022) * 1.5;

  return (
    <div
      className="paper-grain"
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        backgroundColor: THEME.cream,
      }}
    >
      {/* Top-right layered paper sheet */}
      <div
        style={{
          position: 'absolute',
          top: -140 + drift,
          right: -130,
          width: 440,
          height: 440,
          borderRadius: 48,
          backgroundColor: THEME.paperDeep,
          border: `3px solid ${THEME.border}`,
          boxShadow: THEME.shadowLg,
          transform: `rotate(${rotA}deg)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: -170 + drift * 0.7,
          right: -90,
          width: 310,
          height: 310,
          borderRadius: 38,
          backgroundColor: accentColor,
          border: `3px solid ${THEME.border}`,
          boxShadow: THEME.shadowMd,
          transform: `rotate(${rotA + 16}deg)`,
          opacity: 0.92,
        }}
      />

      {/* Bottom-left layered paper sheet */}
      <div
        style={{
          position: 'absolute',
          bottom: -160 + drift2,
          left: -140,
          width: 480,
          height: 480,
          borderRadius: 54,
          backgroundColor: THEME.paperWarm,
          border: `3px solid ${THEME.border}`,
          boxShadow: THEME.shadowLg,
          transform: `rotate(${rotB}deg)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: -210 + drift2 * 0.8,
          left: -100,
          width: 320,
          height: 320,
          borderRadius: 40,
          backgroundColor: THEME.paper,
          border: `3px solid ${THEME.border}`,
          boxShadow: THEME.shadowMd,
          transform: `rotate(${rotB - 14}deg)`,
        }}
      />
    </div>
  );
};

/**
 * Reusable Paper-Cut Layer with spring entrance + gentle float.
 */
export const PaperLayer = ({
  children,
  delay = 0,
  direction = 'up', // 'up' | 'down' | 'left' | 'right' | 'unfold' | 'pop'
  floatAmp = 5,
  floatPhase = 0,
  bg = THEME.paper,
  padding = 28,
  radius = 24,
  shadow = THEME.shadowLg,
  style = {},
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.85 },
  });

  const floatY = floatAmp > 0 ? Math.sin((frame + floatPhase * 20) * 0.055) * floatAmp : 0;

  let transform = '';
  if (direction === 'up') {
    const y = interpolate(progress, [0, 1], [90, 0]);
    transform = `translateY(${y + floatY}px) scale(${interpolate(progress, [0, 1], [0.94, 1])})`;
  } else if (direction === 'down') {
    const y = interpolate(progress, [0, 1], [-90, 0]);
    transform = `translateY(${y + floatY}px)`;
  } else if (direction === 'left') {
    const x = interpolate(progress, [0, 1], [140, 0]);
    transform = `translateX(${x}px) translateY(${floatY}px)`;
  } else if (direction === 'right') {
    const x = interpolate(progress, [0, 1], [-140, 0]);
    transform = `translateX(${x}px) translateY(${floatY}px)`;
  } else if (direction === 'unfold') {
    const scaleY = interpolate(progress, [0, 1], [0.15, 1]);
    const rotX = interpolate(progress, [0, 1], [35, 0]);
    transform = `perspective(900px) rotateX(${rotX}deg) scaleY(${scaleY}) translateY(${floatY}px)`;
  } else {
    const scale = interpolate(progress, [0, 1], [0.65, 1]);
    transform = `scale(${scale}) translateY(${floatY}px)`;
  }

  return (
    <div
      style={{
        backgroundColor: bg,
        border: `3.5px solid ${THEME.border}`,
        borderRadius: radius,
        boxShadow: shadow,
        padding,
        opacity: interpolate(progress, [0, 0.25], [0, 1], { extrapolateRight: 'clamp' }),
        transform,
        transformOrigin: 'center center',
        minWidth: 0,
        boxSizing: 'border-box',
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/**
 * Mobile-sized Papermorphism Headline + Category Tag.
 */
export const PaperHeadline = ({
  badge,
  badgeColor = THEME.orange,
  title,
  subtitle,
  delay = 4,
  align = 'center',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const badgeAnim = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 14, stiffness: 150 },
  });

  const titleAnim = spring({
    frame: Math.max(0, frame - (delay + 5)),
    fps,
    config: { damping: 15, stiffness: 130 },
  });

  const subAnim = spring({
    frame: Math.max(0, frame - (delay + 12)),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: align === 'center' ? 'center' : 'flex-start',
        textAlign: align,
        gap: 18,
        width: '100%',
      }}
    >
      {badge && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            backgroundColor: badgeColor,
            color: THEME.paper,
            border: `3px solid ${THEME.border}`,
            boxShadow: THEME.shadowSm,
            borderRadius: 999,
            padding: '10px 26px',
            fontFamily: THEME.fontBody,
            fontWeight: 600,
            fontSize: 26,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            opacity: interpolate(badgeAnim, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }),
            transform: `translateY(${interpolate(badgeAnim, [0, 1], [-24, 0])}px) scale(${interpolate(badgeAnim, [0, 1], [0.85, 1])})`,
          }}
        >
          {badge}
        </div>
      )}

      <div
        style={{
          fontFamily: THEME.fontHeading,
          fontWeight: 700,
          fontSize: 70,
          lineHeight: 1.08,
          letterSpacing: '-0.02em',
          color: THEME.ink,
          opacity: interpolate(titleAnim, [0, 0.3], [0, 1], { extrapolateRight: 'clamp' }),
          transform: `translateY(${interpolate(titleAnim, [0, 1], [34, 0])}px)`,
        }}
      >
        {title}
      </div>

      {subtitle && (
        <div
          style={{
            fontFamily: THEME.fontBody,
            fontWeight: 500,
            fontSize: 32,
            lineHeight: 1.35,
            color: THEME.text2,
            maxWidth: 820,
            opacity: interpolate(subAnim, [0, 0.35], [0, 1], { extrapolateRight: 'clamp' }),
            transform: `translateY(${interpolate(subAnim, [0, 1], [22, 0])}px)`,
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
};

/**
 * Reusable Paper-Cut Tool Card (matches ToolNest dashboard .tool-card).
 */
export const PaperToolCard = ({
  icon,
  title,
  tag,
  accent = THEME.orange,
  delay = 0,
  direction = 'up',
  floatPhase = 0,
  style = {},
}) => {
  return (
    <PaperLayer
      delay={delay}
      direction={direction}
      floatAmp={4}
      floatPhase={floatPhase}
      padding="26px 24px"
      radius={22}
      shadow={THEME.shadowMd}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        ...style,
      }}
    >
      <div
        style={{
          width: 74,
          height: 74,
          borderRadius: 18,
          backgroundColor: accent,
          border: `3px solid ${THEME.border}`,
          boxShadow: THEME.shadowSm,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon}
      </div>
      <div
        style={{
          fontFamily: THEME.fontHeading,
          fontWeight: 700,
          fontSize: 32,
          color: THEME.ink,
          lineHeight: 1.15,
        }}
      >
        {title}
      </div>
      {tag && (
        <div
          style={{
            fontFamily: THEME.fontBody,
            fontWeight: 600,
            fontSize: 22,
            color: THEME.text3,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}
        >
          {tag}
        </div>
      )}
    </PaperLayer>
  );
};

/**
 * Smooth paper-fold wipe transition at the end of a scene.
 */
export const SceneFoldOut = ({ duration = 150, fadeFrames = 12 }) => {
  const frame = useCurrentFrame();
  const exitStart = duration - fadeFrames;
  if (frame < exitStart) return null;

  const t = interpolate(frame, [exitStart, duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: THEME.cream,
        opacity: t,
        pointerEvents: 'none',
      }}
    />
  );
};
