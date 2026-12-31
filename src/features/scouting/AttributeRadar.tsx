import { ATTRIBUTE_INFO, ATTRIBUTE_ORDER, type AttributeKey, type Attributes } from '../../shared/scouting';

interface AttributeRadarProps {
  attributes: Attributes;
  active: AttributeKey | null;
  onActivate: (key: AttributeKey | null) => void;
}

const SIZE = 220;
const CENTER = SIZE / 2;
const RADIUS = 78;

function point(index: number, value: number): [number, number] {
  const angle = (Math.PI * 2 * index) / ATTRIBUTE_ORDER.length - Math.PI / 2;
  const r = (value / 99) * RADIUS;
  return [CENTER + r * Math.cos(angle), CENTER + r * Math.sin(angle)];
}

/** A hexagon with one axis per attribute. Each axis label is a button that highlights its row. */
export function AttributeRadar({ attributes, active, onActivate }: AttributeRadarProps) {
  const shape = ATTRIBUTE_ORDER.map((key, index) => point(index, attributes[key]).join(',')).join(' ');
  return (
    <svg aria-hidden="true" className="mx-auto w-full max-w-[240px]" viewBox={`0 0 ${SIZE} ${SIZE}`}>
      {[33, 66, 99].map((ring) => (
        <polygon
          className="radar-ring"
          key={ring}
          points={ATTRIBUTE_ORDER.map((_, index) => point(index, ring).join(',')).join(' ')}
        />
      ))}
      {ATTRIBUTE_ORDER.map((key, index) => {
        const [x, y] = point(index, 99);
        return <line className="radar-ring" key={key} x1={CENTER} x2={x} y1={CENTER} y2={y} />;
      })}
      <polygon className="radar-shape" points={shape} />
      {ATTRIBUTE_ORDER.map((key, index) => {
        const [x, y] = point(index, attributes[key]);
        const [lx, ly] = point(index, 122);
        return (
          <g
            className={`radar-axis ${active === key ? 'is-active' : ''}`}
            key={key}
            onMouseEnter={() => onActivate(key)}
            onMouseLeave={() => onActivate(null)}
          >
            <circle cx={x} cy={y} r={active === key ? 5 : 3.5} />
            <text dominantBaseline="middle" textAnchor="middle" x={lx} y={ly}>
              {ATTRIBUTE_INFO[key].short}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
