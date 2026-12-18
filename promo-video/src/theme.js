// ToolNest Papermorphism Design Tokens (matching KE-Tools/css/papermorphism.css)
export const THEME = {
  // Surfaces
  cream: '#eee9da',       // --bg-0
  paper: '#fffdf7',       // --paper / --bg-1
  paperDeep: '#f4efdf',   // --paper-deep / --bg-2
  paperWarm: '#e8e0cb',   // --bg-3
  lightGray: '#eceae2',

  // Ink & Outlines
  ink: '#29281f',         // --ink / --text-1
  border: '#3b392f',      // --border
  borderSoft: '#d8cfb7',  // --border-soft
  text2: '#625f52',       // --text-2
  text3: '#85806e',       // --text-3

  // Accents
  orange: '#df6647',      // --blue / --cutout
  orangeBright: '#ef7958',
  orangeSoft: 'rgba(223, 102, 71, 0.14)',
  teal: '#4e9e89',        // --cutout-two / --cyan
  tealSoft: 'rgba(78, 158, 137, 0.14)',
  gold: '#dba840',        // --gold
  goldSoft: 'rgba(219, 168, 64, 0.18)',

  // Hard Paper-Cut Shadows
  shadowLg: '8px 10px 0px rgba(41, 40, 31, 0.18)',
  shadowMd: '5px 6px 0px rgba(41, 40, 31, 0.18)',
  shadowSm: '3px 4px 0px rgba(41, 40, 31, 0.16)',

  // Typography
  fontHeading: '"Outfit", system-ui, sans-serif',
  fontBody: '"Sora", system-ui, sans-serif',
  fontMono: '"SFMono-Regular", Consolas, monospace',
};

export const VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 1800, // 60 seconds covering all 180+ tools
  sceneFrames: 180,       // 6 seconds per scene (10 scenes)
};
