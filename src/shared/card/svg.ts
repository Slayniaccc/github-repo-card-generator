import type { CardLayout, DrawOp, FontKind, Measure } from './layout';

/**
 * Draws a card layout as an SVG string, for the embed endpoint. Same ops as the canvas, so
 * the two outputs match. No DOM: this runs on the server too.
 */

// Advance widths in hundredths of an em for printable ASCII (32 to 126), measured from
// Barlow Condensed 500 and Arial. Anything else counts as wide, so text is cut rather than overflowing.
const NUM_WIDTHS = [
  20, 26, 27, 60, 43, 78, 56, 14, 25, 25, 36, 44, 19, 32, 20, 36, 45, 27, 41, 42, 44, 42, 42, 38, 43, 41, 23, 21, 44,
  44, 44, 39, 76, 44, 46, 45, 47, 43, 41, 46, 47, 22, 43, 47, 41, 53, 50, 46, 45, 45, 45, 43, 44, 48, 46, 65, 45, 44,
  40, 32, 36, 32, 41, 39, 19, 42, 43, 41, 43, 42, 28, 42, 43, 21, 21, 42, 19, 66, 43, 42, 43, 43, 30, 39, 27, 43, 40,
  57, 40, 39, 36, 30, 16, 30, 47,
];
const BODY_WIDTHS = [
  28, 28, 35, 56, 56, 89, 67, 19, 33, 33, 39, 58, 28, 33, 28, 28, 56, 56, 56, 56, 56, 56, 56, 56, 56, 56, 28, 28, 58,
  58, 58, 56, 102, 67, 67, 72, 72, 67, 61, 78, 72, 28, 50, 67, 56, 83, 72, 78, 67, 78, 72, 67, 61, 72, 67, 94, 67, 67,
  61, 28, 28, 28, 47, 56, 33, 56, 56, 50, 56, 56, 28, 56, 56, 22, 22, 50, 22, 83, 56, 56, 56, 56, 33, 50, 28, 56, 50,
  72, 50, 50, 50, 33, 26, 33, 58,
];
/** system-ui is a little wider than Arial on some systems, so body text gets some slack. */
const BODY_SLACK = 1.06;

export const estimateMeasure: Measure = (text, font, size) => {
  const table = font === 'num' ? NUM_WIDTHS : BODY_WIDTHS;
  let width = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    width += code >= 32 && code < 127 ? table[code - 32] : font === 'num' ? 60 : 100;
  }
  return (width / 100) * size * (font === 'body' ? BODY_SLACK : 1);
};

export function escapeXml(value: string): string {
  return (
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
      // Characters XML 1.0 doesn't allow at all.
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  );
}

const FAMILY: Record<FontKind, string> = {
  num: "'Barlow Condensed', 'Arial Narrow', sans-serif",
  body: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif",
};

export interface SvgOptions {
  /** A data: URI for Barlow Condensed, so the numbers look right inside an <img>, where web fonts can't load. */
  fontDataUri?: string;
  /** A data: URI for the avatar. External images don't load inside an <img> either. */
  avatarDataUri?: string;
}

const round = (value: number) => Math.round(value * 100) / 100;
const opacity = (op: DrawOp) =>
  'opacity' in op && op.opacity !== undefined && op.opacity < 1 ? ` opacity="${op.opacity}"` : '';

function drawOp(op: DrawOp): string {
  switch (op.kind) {
    case 'rect': {
      const radius = op.r ? ` rx="${op.r}"` : '';
      return `<rect x="${round(op.x)}" y="${round(op.y)}" width="${round(op.w)}" height="${round(op.h)}"${radius} fill="${escapeXml(op.fill)}"${opacity(op)}/>`;
    }
    case 'line':
      return `<line x1="${round(op.x1)}" y1="${round(op.y1) + 0.5}" x2="${round(op.x2)}" y2="${round(op.y2) + 0.5}" stroke="${escapeXml(op.color)}" stroke-width="1"${opacity(op)}/>`;
    case 'circle':
      return `<circle cx="${round(op.cx)}" cy="${round(op.cy)}" r="${round(op.r)}" fill="none" stroke="${escapeXml(op.stroke)}" stroke-width="2.5"/>`;
    case 'text': {
      const anchor = op.align === 'right' ? ' text-anchor="end"' : op.align === 'center' ? ' text-anchor="middle"' : '';
      const weight = op.weight ?? (op.font === 'num' ? 500 : 400);
      return `<text x="${round(op.x)}" y="${round(op.y)}" class="${op.font}" font-size="${op.size}" font-weight="${weight}" fill="${escapeXml(op.color)}"${anchor}${opacity(op)}>${escapeXml(op.text)}</text>`;
    }
  }
}

export function renderSvg(layout: CardLayout, options: SvgOptions = {}): string {
  const fontFace = options.fontDataUri
    ? `@font-face{font-family:'Barlow Condensed';font-weight:500;src:url(${options.fontDataUri}) format('woff2')}`
    : '';
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.width}" height="${layout.height}" viewBox="0 0 ${layout.width} ${layout.height}" role="img" aria-label="${escapeXml(layout.description)}">`,
    `<title>${escapeXml(layout.description)}</title>`,
    `<style>${fontFace}text{white-space:pre}.num{font-family:${FAMILY.num}}.body{font-family:${FAMILY.body}}</style>`,
    ...layout.ops.map(drawOp),
  ];

  // The avatar goes over the initials, clipped to its circle, as on the canvas.
  const circle = layout.ops.find((op) => op.kind === 'circle' && op.avatar);
  const backdrop = layout.ops[0];
  if (options.avatarDataUri && circle?.kind === 'circle') {
    const r = circle.r - 2;
    const box = `x="${round(circle.cx - r)}" y="${round(circle.cy - r)}" width="${round(r * 2)}" height="${round(r * 2)}"`;
    parts.push(
      `<clipPath id="face"><circle cx="${round(circle.cx)}" cy="${round(circle.cy)}" r="${round(r)}"/></clipPath>`,
      '<g clip-path="url(#face)">',
      backdrop.kind === 'rect' ? `<rect ${box} fill="${escapeXml(backdrop.fill)}"/>` : '',
      `<image href="${escapeXml(options.avatarDataUri)}" ${box} preserveAspectRatio="xMidYMid slice"/>`,
      '</g>',
    );
  }
  parts.push('</svg>');
  return parts.join('');
}

/** A small card that says what went wrong, so a broken embed still reads as something. */
export function errorSvg(message: string): string {
  const width = 360;
  return renderSvg({
    width,
    height: 72,
    description: `Scouted card unavailable: ${message}`,
    ops: [
      { kind: 'rect', x: 0, y: 0, w: width, h: 72, r: 12, fill: '#f3eee1' },
      { kind: 'text', x: 20, y: 32, text: 'Scouted', font: 'num', size: 20, color: '#14532d' },
      {
        kind: 'text',
        x: 20,
        y: 54,
        text: message.slice(0, 60),
        font: 'body',
        size: 13,
        color: '#1d1f17',
        opacity: 0.8,
      },
    ],
  });
}
