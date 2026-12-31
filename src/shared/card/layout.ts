/**
 * Card layout as plain data. The canvas (Card Studio) and the SVG endpoint both draw these
 * operations, so the two outputs can't drift apart. No DOM in here.
 */
import { ATTRIBUTE_INFO, ATTRIBUTE_ORDER, CHECK_INFO, type Attributes, type CheckKey } from '../scouting';

export type FontKind = 'num' | 'body';
export interface TextOp {
  kind: 'text';
  x: number;
  y: number;
  text: string;
  font: FontKind;
  size: number;
  weight?: 400 | 500;
  color: string;
  opacity?: number;
  align?: 'left' | 'right' | 'center';
}
export interface RectOp {
  kind: 'rect';
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  fill: string;
  opacity?: number;
}
export interface LineOp {
  kind: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  opacity?: number;
}
export interface CircleOp {
  kind: 'circle';
  cx: number;
  cy: number;
  r: number;
  stroke: string;
  /** Draw the avatar inside, if the renderer has one; otherwise the fallback text ops already show initials. */
  avatar?: boolean;
}
export type DrawOp = TextOp | RectOp | LineOp | CircleOp;

export interface CardLayout {
  width: number;
  height: number;
  ops: DrawOp[];
  /** One sentence for alt text and aria-label. */
  description: string;
}

export type Measure = (text: string, font: FontKind, size: number) => number;

export const KITS = {
  pitch: { label: 'Pitch', background: '#14532d', ink: '#eef3ec' },
  floodlight: { label: 'Floodlight', background: '#14233f', ink: '#e9eef8' },
  paper: { label: 'Paper', background: '#f3eee1', ink: '#1d1f17' },
  away: { label: 'Away', background: '#e8e2d0', ink: '#14532d' },
} as const;
export type KitKey = keyof typeof KITS;
export const KIT_ORDER = Object.keys(KITS) as KitKey[];

/** Cuts text to fit `max` pixels, ending with an ellipsis. */
export function fitText(text: string, max: number, measure: Measure, font: FontKind, size: number): string {
  if (measure(text, font, size) <= max) return text;
  let end = text.length;
  while (end > 1 && measure(`${text.slice(0, end)}…`, font, size) > max) end -= 1;
  return `${text.slice(0, end).trimEnd()}…`;
}

/** Splits text into at most `lines` lines of `max` pixels; the last line ends with an ellipsis if cut. */
export function wrapText(text: string, max: number, lines: number, measure: Measure, size: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let line = '';
  for (let index = 0; index < words.length; index += 1) {
    const next = line ? `${line} ${words[index]}` : words[index];
    if (measure(next, 'body', size) <= max) {
      line = next;
      continue;
    }
    if (line) out.push(line);
    line = words[index];
    if (out.length === lines - 1) {
      const rest = [line, ...words.slice(index + 1)].join(' ');
      out.push(fitText(rest, max, measure, 'body', size));
      return out;
    }
  }
  if (line) out.push(fitText(line, max, measure, 'body', size));
  return out.slice(0, lines);
}

function stripes(width: number, height: number, ink: string): RectOp[] {
  const ops: RectOp[] = [];
  for (let x = 28; x < width; x += 56) ops.push({ kind: 'rect', x, y: 0, w: 28, h: height, fill: ink, opacity: 0.03 });
  return ops;
}

export interface PlayerCardInput {
  login: string;
  initials: string;
  overall: number;
  position: string | null;
  attributes: Attributes;
  ratedOn: string;
}
export interface PlayerCardOptions {
  kit: KitKey;
  showPosition: boolean;
  showFace: boolean;
}

export const PLAYER_SIZE = { width: 360, height: 504 };

export function playerCardLayout(input: PlayerCardInput, options: PlayerCardOptions, measure: Measure): CardLayout {
  const { width, height } = PLAYER_SIZE;
  const { background, ink } = KITS[options.kit];
  const pad = 28;
  const ops: DrawOp[] = [
    { kind: 'rect', x: 0, y: 0, w: width, h: height, r: 20, fill: background },
    ...stripes(width, height, ink),
  ];

  ops.push({ kind: 'text', x: pad, y: pad + 70, text: String(input.overall), font: 'num', size: 88, color: ink });
  if (options.showPosition && input.position) {
    ops.push({
      kind: 'text',
      x: pad + 2,
      y: pad + 106,
      text: input.position,
      font: 'num',
      size: 28,
      color: ink,
      opacity: 0.85,
    });
  }
  if (options.showFace) {
    const cx = width - pad - 46;
    const cy = pad + 46;
    ops.push({ kind: 'circle', cx, cy, r: 46, stroke: ink, avatar: true });
    ops.push({
      kind: 'text',
      x: cx,
      y: cy + 14,
      text: input.initials,
      font: 'num',
      size: 38,
      color: ink,
      align: 'center',
    });
  }

  const nameY = 262;
  ops.push({
    kind: 'text',
    x: pad,
    y: nameY,
    text: fitText(input.login, width - pad * 2, measure, 'num', 40),
    font: 'num',
    size: 40,
    color: ink,
  });
  ops.push({ kind: 'line', x1: pad, y1: nameY + 18, x2: width - pad, y2: nameY + 18, color: ink, opacity: 0.35 });

  const columnX = [pad, width / 2 + 8];
  ATTRIBUTE_ORDER.forEach((key, index) => {
    const x = columnX[index % 2];
    const y = nameY + 70 + Math.floor(index / 2) * 46;
    ops.push({ kind: 'text', x, y, text: String(input.attributes[key]), font: 'num', size: 34, color: ink });
    ops.push({
      kind: 'text',
      x: x + 48,
      y: y - 2,
      text: ATTRIBUTE_INFO[key].label,
      font: 'body',
      size: 17,
      color: ink,
    });
  });
  ops.push({
    kind: 'text',
    x: pad,
    y: height - pad,
    text: `Scouted · ${input.ratedOn}`,
    font: 'body',
    size: 14,
    color: ink,
    opacity: 0.7,
  });

  return {
    width,
    height,
    ops,
    description: `Scouted player card for ${input.login}: rating ${input.overall}. ${ATTRIBUTE_ORDER.map(
      (key) => `${ATTRIBUTE_INFO[key].label} ${input.attributes[key]}`,
    ).join(', ')}.`,
  };
}

export interface RepoCardInput {
  owner: string;
  name: string;
  description: string | null;
  score: number;
  language: string | null;
  languageColor: string;
  stars: number;
  checks: Record<CheckKey, boolean>;
  pushed: string;
}
export interface RepoCardOptions {
  kit: KitKey;
  showChecks: boolean;
  showDescription: boolean;
}

export const REPO_SIZE = { width: 600, height: 260 };

export function repoCardLayout(input: RepoCardInput, options: RepoCardOptions, measure: Measure): CardLayout {
  const { width, height } = REPO_SIZE;
  const { background, ink } = KITS[options.kit];
  const pad = 28;
  const textX = pad + 104;
  const textWidth = width - textX - pad;
  const ops: DrawOp[] = [
    { kind: 'rect', x: 0, y: 0, w: width, h: height, r: 18, fill: background },
    ...stripes(width, height, ink),
  ];

  ops.push({ kind: 'text', x: pad, y: pad + 66, text: String(input.score), font: 'num', size: 80, color: ink });
  ops.push({ kind: 'text', x: pad + 2, y: pad + 92, text: 'of 100', font: 'body', size: 14, color: ink, opacity: 0.7 });

  ops.push({
    kind: 'text',
    x: textX,
    y: pad + 18,
    text: fitText(input.owner, textWidth, measure, 'body', 15),
    font: 'body',
    size: 15,
    color: ink,
    opacity: 0.75,
  });
  ops.push({
    kind: 'text',
    x: textX,
    y: pad + 52,
    text: fitText(input.name, textWidth, measure, 'num', 34),
    font: 'num',
    size: 34,
    color: ink,
  });

  let y = pad + 84;
  if (options.showDescription && input.description) {
    for (const line of wrapText(input.description, textWidth, 2, measure, 16)) {
      ops.push({ kind: 'text', x: textX, y, text: line, font: 'body', size: 16, color: ink, opacity: 0.85 });
      y += 22;
    }
  }
  if (options.showChecks) {
    y += 8;
    let x = textX;
    for (const key of ['tests', 'ci', 'readme', 'licence'] as CheckKey[]) {
      const label = `${input.checks[key] ? '✓' : '–'} ${input.checks[key] ? CHECK_INFO[key].label : CHECK_INFO[key].missing}`;
      const w = measure(label, 'body', 15) + 18;
      if (x + w > width - pad) {
        x = textX;
        y += 24;
      }
      ops.push({
        kind: 'text',
        x,
        y,
        text: label,
        font: 'body',
        size: 15,
        color: ink,
        opacity: input.checks[key] ? 1 : 0.6,
      });
      x += w;
    }
  }

  const footY = height - pad;
  ops.push({ kind: 'line', x1: pad, y1: footY - 26, x2: width - pad, y2: footY - 26, color: ink, opacity: 0.3 });
  const meta = [input.language, input.stars ? `★ ${input.stars}` : null, input.pushed].filter(Boolean).join('   ');
  if (input.language) ops.push({ kind: 'rect', x: pad, y: footY - 11, w: 10, h: 10, r: 5, fill: input.languageColor });
  ops.push({
    kind: 'text',
    x: pad + (input.language ? 16 : 0),
    y: footY,
    text: meta,
    font: 'body',
    size: 14,
    color: ink,
    opacity: 0.85,
  });
  ops.push({
    kind: 'text',
    x: width - pad,
    y: footY,
    text: 'Scouted',
    font: 'num',
    size: 18,
    color: ink,
    align: 'right',
  });

  return {
    width,
    height,
    ops,
    description: `Scouted card for ${input.owner}/${input.name}: score ${input.score} out of 100.`,
  };
}
