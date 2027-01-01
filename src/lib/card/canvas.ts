import type { CardLayout, FontKind, Measure } from '../../shared/card/layout';

export const FONT_FAMILY: Record<FontKind, string> = {
  num: '"Barlow Condensed", system-ui, sans-serif',
  body: 'system-ui, -apple-system, "Segoe UI", sans-serif',
};

export function fontString(font: FontKind, size: number, weight = font === 'num' ? 500 : 400): string {
  return `${weight} ${size}px ${FONT_FAMILY[font]}`;
}

let scratch: CanvasRenderingContext2D | null = null;
export const canvasMeasure: Measure = (text, font, size) => {
  scratch ??= document.createElement('canvas').getContext('2d');
  if (!scratch) return text.length * size * 0.5;
  scratch.font = fontString(font, size);
  return scratch.measureText(text).width;
};

export async function fontsReady(): Promise<void> {
  if (!document.fonts) return;
  await Promise.all([document.fonts.load(fontString('num', 40)), document.fonts.ready]);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not load the avatar.'));
    image.src = src;
  });
}

/** Sizes the canvas for `scale` device pixels per unit and draws the layout. */
export function drawLayout(
  canvas: HTMLCanvasElement,
  layout: CardLayout,
  scale: number,
  avatar?: HTMLImageElement | null,
): void {
  canvas.width = Math.round(layout.width * scale);
  canvas.height = Math.round(layout.height * scale);
  const context = canvas.getContext('2d');
  if (!context) return;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, layout.width, layout.height);

  for (const op of layout.ops) {
    context.globalAlpha = 'opacity' in op && op.opacity !== undefined ? op.opacity : 1;
    if (op.kind === 'rect') {
      context.fillStyle = op.fill;
      context.beginPath();
      context.roundRect(op.x, op.y, op.w, op.h, op.r ?? 0);
      context.fill();
    } else if (op.kind === 'line') {
      context.strokeStyle = op.color;
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(op.x1, op.y1 + 0.5);
      context.lineTo(op.x2, op.y2 + 0.5);
      context.stroke();
    } else if (op.kind === 'circle') {
      context.strokeStyle = op.stroke;
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(op.cx, op.cy, op.r, 0, Math.PI * 2);
      context.stroke();
    } else {
      context.fillStyle = op.color;
      context.font = fontString(op.font, op.size, op.weight);
      context.textAlign = op.align ?? 'left';
      context.textBaseline = 'alphabetic';
      context.fillText(op.text, op.x, op.y);
    }
  }
  context.globalAlpha = 1;

  // The avatar goes over the initials, clipped to its circle, so a failed load still shows initials.
  const circle = layout.ops.find((op) => op.kind === 'circle' && op.avatar);
  if (avatar && circle?.kind === 'circle') {
    const backdrop = layout.ops[0];
    context.save();
    context.beginPath();
    context.arc(circle.cx, circle.cy, circle.r - 2, 0, Math.PI * 2);
    context.clip();
    if (backdrop.kind === 'rect') {
      context.fillStyle = backdrop.fill;
      context.fill();
    }
    const size = (circle.r - 2) * 2;
    context.drawImage(avatar, circle.cx - size / 2, circle.cy - size / 2, size, size);
    context.restore();
  }
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image.'))), 'image/png');
    } catch (reason) {
      reject(reason instanceof Error ? reason : new Error('Could not create the image.'));
    }
  });
}

export const canCopyImages = (): boolean =>
  typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function';
