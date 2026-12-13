// Vaatika's own flat plant illustrations, drawn for this app (no third-party artwork).
// Each drawing sits on a 64 x 64 grid; PlantAvatar puts it on a soft tinted tile.
import type { ReactNode } from 'react';
import type { ArtKey } from '../plant-art-match';

const c = {
  leaf: '#6f9e4f',
  leafD: '#44713a',
  leafL: '#9cc46a',
  stem: '#7b5a3c',
  red: '#cf4637',
  redD: '#9c2d26',
  yellow: '#f2c437',
  yellowD: '#d39a1b',
  orange: '#ef8a2d',
  orangeD: '#c76616',
  purple: '#6d3b7c',
  purpleD: '#4b2659',
  pink: '#e5658c',
  pinkD: '#b5426a',
  cream: '#fff6e2',
  white: '#fbf8f0',
  brown: '#9b6a43',
  brownD: '#6c4629',
  clay: '#c4683f',
  clayD: '#9c4b2a',
  ink: '#3b2a1e',
};

/** A pointed leaf from (x, y) outward, rotated by `r` degrees (0 points up). */
function Leaf({
  x,
  y,
  r = 0,
  l = 16,
  w = 9,
  fill = c.leaf,
  vein = true,
}: {
  x: number;
  y: number;
  r?: number;
  l?: number;
  w?: number;
  fill?: string;
  vein?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <path
        d={`M0 0 C${w} ${-l * 0.3} ${w * 0.7} ${-l * 0.8} 0 ${-l} C${-w * 0.7} ${-l * 0.8} ${-w} ${-l * 0.3} 0 0Z`}
        fill={fill}
      />
      {vein && (
        <path
          d={`M0 -1 L0 ${-l * 0.82}`}
          stroke="#fff"
          strokeOpacity=".35"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

/** A rounded leaf (basil, money plant). */
function RoundLeaf({
  x,
  y,
  r = 0,
  s = 1,
  fill = c.leaf,
}: {
  x: number;
  y: number;
  r?: number;
  s?: number;
  fill?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d="M0 0 C8 -2 10 -12 0 -16 C-10 -12 -8 -2 0 0Z" fill={fill} />
      <path d="M0 -1 L0 -12" stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" strokeLinecap="round" />
    </g>
  );
}

function Pot({ y = 44 }: { y?: number }) {
  return (
    <g>
      <path
        d={`M19 ${y + 4} L45 ${y + 4} L42 ${y + 17} Q41.5 ${y + 18} 40.5 ${y + 18} L23.5 ${y + 18} Q22.5 ${y + 18} 22 ${y + 17}Z`}
        fill={c.clay}
      />
      <rect x="16.5" y={y} width="31" height="6" rx="2" fill={c.clayD} />
    </g>
  );
}

const Shine = ({
  cx,
  cy,
  rx = 3,
  ry = 5,
  r = -30,
}: {
  cx: number;
  cy: number;
  rx?: number;
  ry?: number;
  r?: number;
}) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" opacity=".32" transform={`rotate(${r} ${cx} ${cy})`} />
);

const dots = (pts: [number, number][], r: number, fill: string) =>
  pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} fill={fill} />);

/** Five or more petals around a centre. */
function Petals({
  n,
  cx,
  cy,
  l,
  w,
  fill,
  offset = 0,
}: {
  n: number;
  cx: number;
  cy: number;
  l: number;
  w: number;
  fill: string;
  offset?: number;
}) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <ellipse
          key={i}
          cx={cx}
          cy={cy - l / 2}
          rx={w / 2}
          ry={l / 2}
          fill={fill}
          transform={`rotate(${offset + (360 / n) * i} ${cx} ${cy})`}
        />
      ))}
    </g>
  );
}

export const ART: Record<ArtKey, ReactNode> = {
  // ---------- Fruit ----------
  pomegranate: (
    <>
      <Leaf x={36} y={17} r={50} l={14} w={8} />
      <circle cx="31" cy="37" r="18" fill={c.red} />
      <path d="M24 21 L26 15 L29 19 L31 13 L33 19 L36 15 L38 21Z" fill={c.redD} />
      <path
        d="M17 44 Q31 56 45 44"
        stroke={c.redD}
        strokeWidth="2"
        fill="none"
        opacity=".35"
        strokeLinecap="round"
      />
      <Shine cx={22} cy={31} />
    </>
  ),
  mango: (
    <>
      <path d="M40 16 Q42 11 46 9" stroke={c.stem} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <Leaf x={44} y={11} r={-75} l={17} w={9} />
      <g transform="rotate(-35 32 37)">
        <path
          d="M32 15 C44 15 49 28 48 39 C47 51 40 58 31 58 C23 58 16 53 16 44 C16 36 22 33 22 27 C22 20 25 15 32 15Z"
          fill={c.yellow}
        />
        <path
          d="M32 15 C44 15 49 28 48 39 C47 51 40 58 31 58 C40 50 42 28 32 15Z"
          fill={c.orange}
          opacity=".8"
        />
        <ellipse cx="40" cy="26" rx="5" ry="8" fill={c.red} opacity=".35" />
      </g>
    </>
  ),
  lemon: (
    <>
      <Leaf x={30} y={22} r={-40} l={16} w={9} fill={c.leafD} />
      <Leaf x={33} y={22} r={20} l={14} w={8} />
      <g transform="rotate(-18 32 38)">
        <ellipse cx="32" cy="38" rx="19" ry="13" fill={c.yellow} />
        <ellipse cx="12.5" cy="38" rx="3" ry="2.6" fill={c.yellow} />
        <ellipse cx="51.5" cy="38" rx="3" ry="2.6" fill={c.yellowD} />
        <path
          d="M28 51 Q42 50 49 42"
          stroke={c.yellowD}
          strokeWidth="2.5"
          fill="none"
          opacity=".5"
          strokeLinecap="round"
        />
      </g>
      <Shine cx={23} cy={36} rx={3} ry={6} r={70} />
    </>
  ),
  orange: (
    <>
      <circle cx="32" cy="37" r="19" fill={c.orange} />
      <path
        d="M20 50 Q32 60 46 47"
        stroke={c.orangeD}
        strokeWidth="3"
        fill="none"
        opacity=".45"
        strokeLinecap="round"
      />
      {dots(
        [
          [38, 30],
          [42, 38],
          [36, 44],
          [27, 47],
          [44, 45],
          [31, 36],
        ],
        0.9,
        c.orangeD,
      )}
      <path d="M32 18 L32 14" stroke={c.stem} strokeWidth="2.5" strokeLinecap="round" />
      <Leaf x={32} y={16} r={55} l={16} w={9} />
      <Shine cx={23} cy={30} />
    </>
  ),
  guava: (
    <>
      <Leaf x={33} y={16} r={-55} l={16} w={8} fill={c.leafD} />
      <path
        d="M32 16 C44 16 52 28 51 40 C50 51 42 57 32 57 C22 57 14 51 13 40 C12 28 20 16 32 16Z"
        fill="#b5cf62"
      />
      <path d="M32 57 C42 57 50 51 51 40 C51 34 49 29 46 25 C49 38 43 51 32 57Z" fill="#8fb04a" />
      <path d="M32 55 l-2 -2 l2 -2 l2 2z" fill={c.brownD} />
      {dots(
        [
          [24, 33],
          [38, 40],
          [29, 46],
          [41, 30],
        ],
        0.9,
        '#7f9b3e',
      )}
      <Shine cx={22} cy={30} />
    </>
  ),
  papaya: (
    <>
      <path d="M32 9 Q31 6 33 4" stroke={c.stem} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path
        d="M32 9 C46 9 52 26 50 40 C48 52 41 59 32 59 C23 59 16 52 14 40 C12 26 18 9 32 9Z"
        fill="#7da445"
      />
      <path
        d="M32 13 C43 13 47 27 46 39 C45 50 39 55 32 55 C25 55 19 50 18 39 C17 27 21 13 32 13Z"
        fill={c.orange}
      />
      <path
        d="M32 26 C37 26 39 33 38 40 C37 46 35 48 32 48 C29 48 27 46 26 40 C25 33 27 26 32 26Z"
        fill={c.orangeD}
      />
      {dots(
        [
          [30, 31],
          [34, 31],
          [32, 35],
          [29, 38],
          [35, 38],
          [32, 41],
          [30, 44],
          [34, 44],
        ],
        1.8,
        '#2f241c',
      )}
    </>
  ),
  banana: (
    <>
      <path d="M44 12 L47 9" stroke={c.brownD} strokeWidth="4" strokeLinecap="round" />
      <path d="M45 13 C49 30 42 50 14 50 C11 50 11 47 14 46 C34 44 41 30 41 14Z" fill={c.yellowD} />
      <path d="M45 13 C52 32 46 52 20 56 C17 56 17 53 19 52 C38 47 44 32 41 14Z" fill={c.yellow} />
      <path d="M44 13 C56 28 54 48 32 58 C29 59 28 56 31 55 C47 45 49 30 41 15Z" fill="#f6d661" />
      <path
        d="M14 46 l-3 1.5 M19 52 l-3 1.5 M31 55 l-3 2"
        stroke={c.brownD}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </>
  ),
  fig: (
    <>
      <path d="M32 13 L32 8" stroke={c.stem} strokeWidth="2.5" strokeLinecap="round" />
      <Leaf x={32} y={11} r={-60} l={15} w={10} />
      <path
        d="M32 13 C36 13 37 20 42 26 C50 35 50 50 40 55 C35 58 29 58 24 55 C14 50 14 35 22 26 C27 20 28 13 32 13Z"
        fill={c.purple}
      />
      <path d="M40 55 C49 50 50 36 43 27 C46 38 44 49 32 57 C35 57.5 38 56.5 40 55Z" fill={c.purpleD} />
      <path
        d="M32 16 L32 50 M27 28 Q24 40 27 52 M37 28 Q40 40 37 52"
        stroke="#fff"
        strokeOpacity=".12"
        strokeWidth="1.5"
        fill="none"
      />
      <Shine cx={24} cy={38} rx={2.5} ry={6} r={10} />
    </>
  ),
  chikoo: (
    <>
      <Leaf x={30} y={19} r={-50} l={17} w={8} fill={c.leafD} />
      <Leaf x={33} y={19} r={35} l={15} w={7} />
      <ellipse cx="32" cy="38" rx="17" ry="18" fill={c.brown} />
      <path d="M47 30 C52 42 46 56 32 56 C42 52 47 42 47 30Z" fill={c.brownD} opacity=".5" />
      {dots(
        [
          [25, 32],
          [36, 29],
          [40, 40],
          [28, 45],
          [34, 50],
          [22, 40],
        ],
        0.9,
        '#c79a6c',
      )}
      <Shine cx={24} cy={30} />
    </>
  ),
  starfruit: (
    <>
      <path
        d="M32 8 L38.5 23.5 L55 24.5 L42.5 35.5 L46.5 52 L32 43 L17.5 52 L21.5 35.5 L9 24.5 L25.5 23.5Z"
        fill="#e3c63a"
        stroke="#bfa22a"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M32 18 L35.5 26.5 L44.5 27 L37.5 33 L40 42 L32 37 L24 42 L26.5 33 L19.5 27 L28.5 26.5Z"
        fill="#f5e27a"
      />
      {dots(
        [
          [32, 29],
          [35, 32],
          [29, 32],
          [33.5, 35.5],
          [30.5, 35.5],
        ],
        1.2,
        '#b8952a',
      )}
    </>
  ),
  berries: (
    <>
      <path
        d="M32 10 Q33 20 26 28 M32 14 Q38 22 40 30"
        stroke={c.stem}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <Leaf x={32} y={12} r={60} l={17} w={9} />
      <Leaf x={32} y={12} r={-65} l={14} w={8} fill={c.leafD} />
      {[
        [24, 36],
        [36, 38],
        [29, 47],
        [42, 48],
        [20, 47],
      ].map(([x, y], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y} rx="6.5" ry="7.5" fill={c.purpleD} />
          <ellipse cx={x - 2} cy={y - 3} rx="1.6" ry="2.6" fill="#fff" opacity=".35" />
        </g>
      ))}
    </>
  ),
  grapes: (
    <>
      <path d="M32 14 L32 7" stroke={c.stem} strokeWidth="2.5" strokeLinecap="round" />
      <Leaf x={33} y={12} r={60} l={17} w={11} />
      {[
        [23, 21],
        [32, 21],
        [41, 21],
        [27.5, 29],
        [36.5, 29],
        [23, 37],
        [32, 37],
        [41, 37],
        [27.5, 45],
        [36.5, 45],
        [32, 53],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="5.2" fill={i % 3 ? c.purple : c.purpleD} />
          <circle cx={x - 1.5} cy={y - 1.8} r="1.3" fill="#fff" opacity=".35" />
        </g>
      ))}
    </>
  ),
  dragonfruit: (
    <>
      <path
        d="M32 9 C46 12 52 28 50 40 C48 52 40 58 32 58 C24 58 16 52 14 40 C12 28 18 12 32 9Z"
        fill="#e2487c"
      />
      <path
        d="M31 12 Q37 8 42 9 Q37 13 35 18Z M21 22 Q20 14 25 12 Q25 18 26 23Z M44 23 Q50 21 53 24 Q48 26 46 30Z M14 36 Q10 31 12 28 Q16 32 18 36Z M47 43 Q53 43 55 46 Q50 48 47 48Z M17 48 Q12 50 11 54 Q16 53 20 51Z M30 57 Q32 62 36 62 Q35 58 35 56Z"
        fill="#7cae46"
      />
      <Shine cx={23} cy={34} rx={3} ry={7} r={15} />
    </>
  ),
  strawberry: (
    <>
      <path
        d="M14 22 C14 18 20 16 32 18 C44 16 50 18 50 22 C52 38 42 54 32 58 C22 54 12 38 14 22Z"
        fill={c.red}
      />
      <path d="M32 58 C42 54 52 38 50 22 C48 36 42 49 32 58Z" fill={c.redD} opacity=".6" />
      {dots(
        [
          [22, 27],
          [32, 26],
          [42, 27],
          [26, 35],
          [38, 35],
          [32, 43],
          [24, 42],
          [40, 43],
          [32, 51],
          [19, 33],
          [45, 33],
        ],
        1.1,
        '#f6d361',
      )}
      <path d="M18 19 L24 22 L26 15 L32 20 L38 15 L40 22 L46 19 L43 25 L32 23 L21 25Z" fill={c.leaf} />
      <path d="M32 19 L32 11" stroke={c.leafD} strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  custardapple: (
    <>
      <path d="M32 14 L32 9" stroke={c.stem} strokeWidth="2.5" strokeLinecap="round" />
      <path
        d="M32 14 C45 14 52 26 51 38 C50 50 42 57 32 57 C22 57 14 50 13 38 C12 26 19 14 32 14Z"
        fill="#9ec266"
      />
      {[
        [26, 22],
        [38, 22],
        [20, 31],
        [32, 30],
        [44, 31],
        [17, 41],
        [26, 40],
        [38, 40],
        [47, 41],
        [21, 50],
        [32, 49],
        [43, 50],
      ].map(([x, y], i) => (
        <path
          key={i}
          d={`M${x - 5} ${y + 2} Q${x} ${y - 6} ${x + 5} ${y + 2}`}
          fill="none"
          stroke="#6f9440"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ))}
    </>
  ),
  amla: (
    <>
      <path d="M22 18 L46 12" stroke={c.stem} strokeWidth="2" strokeLinecap="round" />
      {[24, 29, 34, 39, 44].map((x, i) => (
        <g key={i}>
          <ellipse
            cx={x}
            cy={16 - i * 1.2 - 4}
            rx="1.6"
            ry="4"
            fill={c.leaf}
            transform={`rotate(-14 ${x} ${16 - i * 1.2})`}
          />
          <ellipse
            cx={x}
            cy={16 - i * 1.2 + 4}
            rx="1.6"
            ry="4"
            fill={c.leafD}
            transform={`rotate(-14 ${x} ${16 - i * 1.2})`}
          />
        </g>
      ))}
      <circle cx="25" cy="42" r="12" fill="#c9d86a" />
      <circle cx="41" cy="40" r="11" fill="#b8cc58" />
      <path
        d="M25 30 Q20 42 25 54 M25 30 Q30 42 25 54 M41 29 Q36 40 41 51 M41 29 Q46 40 41 51"
        stroke="#94a945"
        strokeWidth="1.3"
        fill="none"
      />
      <Shine cx={20} cy={37} rx={2} ry={4} />
    </>
  ),
  apple: (
    <>
      <path d="M32 21 Q31 13 35 9" stroke={c.stem} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <Leaf x={34} y={14} r={60} l={14} w={8} />
      <path
        d="M32 22 C40 16 52 20 51 35 C50 49 42 58 36 57 C34 57 33 56 32 56 C31 56 30 57 28 57 C22 58 14 49 13 35 C12 20 24 16 32 22Z"
        fill={c.red}
      />
      <path d="M47 26 C52 38 47 54 36 57 C42 52 48 42 47 26Z" fill={c.redD} opacity=".55" />
      <Shine cx={22} cy={32} />
    </>
  ),
  coconut: (
    <>
      <circle cx="32" cy="36" r="20" fill={c.brownD} />
      <circle cx="32" cy="36" r="16.5" fill={c.white} />
      <circle cx="32" cy="36" r="12" fill="#f1ead8" />
      <path
        d="M17 22 l3 3 M44 20 l-2 4 M50 40 l-4 -1 M14 44 l4 -2"
        stroke="#4a2f1b"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </>
  ),
  jackfruit: (
    <>
      <path d="M32 10 L32 5" stroke={c.stem} strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="32" cy="35" rx="17" ry="24" fill="#a7bb4d" />
      <path d="M46 22 C52 36 48 54 32 59 C44 50 48 38 46 22Z" fill="#86993a" />
      {Array.from({ length: 22 }, (_, i) => {
        const x = 20 + (i % 5) * 6 + (Math.floor(i / 5) % 2) * 3;
        const y = 18 + Math.floor(i / 5) * 8;
        return <circle key={i} cx={x} cy={y} r="1.1" fill="#6d7d2c" />;
      })}
    </>
  ),
  pineapple: (
    <>
      <path d="M32 24 L26 8 L31 16 L32 4 L35 16 L40 8 L35 24Z" fill={c.leaf} />
      <path d="M30 24 L18 14 L28 18Z M34 24 L46 14 L36 18Z" fill={c.leafD} />
      <ellipse cx="32" cy="41" rx="15" ry="18" fill={c.yellow} />
      <path
        d="M20 30 L44 54 M18 40 L36 58 M24 25 L47 48 M44 30 L20 54 M46 40 L28 58 M40 25 L17 48"
        stroke={c.yellowD}
        strokeWidth="1.6"
      />
    </>
  ),
  watermelon: (
    <>
      <path d="M8 26 A24 24 0 0 0 56 26Z" fill="#4f8a3c" />
      <path d="M11.5 26 A20.5 20.5 0 0 0 52.5 26Z" fill="#e9f0c9" />
      <path d="M14 26 A18 18 0 0 0 50 26Z" fill="#e84c4c" />
      {dots(
        [
          [22, 32],
          [32, 36],
          [42, 32],
          [27, 41],
          [37, 41],
        ],
        1.6,
        '#2f241c',
      )}
    </>
  ),

  // ---------- Vegetables ----------
  tomato: (
    <>
      <path
        d="M32 19 C45 18 53 26 52 38 C51 50 42 57 32 57 C22 57 13 50 12 38 C11 26 19 18 32 19Z"
        fill={c.red}
      />
      <path d="M44 22 C52 30 51 48 38 56 C46 47 48 34 44 22Z" fill={c.redD} opacity=".5" />
      <path
        d="M32 21 L24 17 L29 22 L21 25 L30 25 L28 31 L32 26 L36 31 L34 25 L43 25 L35 22 L40 17Z"
        fill={c.leaf}
      />
      <path d="M32 21 L33 13" stroke={c.leafD} strokeWidth="2.5" strokeLinecap="round" />
      <Shine cx={21} cy={34} />
    </>
  ),
  chilli: (
    <>
      <path
        d="M19 15 C24 13 28 15 28 19 C30 33 38 45 52 53 C54 55 52 57 49 56 C32 51 20 38 18 22 C17 19 17 17 19 15Z"
        fill={c.red}
      />
      <path d="M28 21 C31 34 39 45 51 53 C38 49 30 38 28 21Z" fill={c.redD} opacity=".5" />
      <path d="M17 18 C17 13 22 11 28 14 C29 18 25 21 21 21 C19 21 17 20 17 18Z" fill={c.leaf} />
      <path d="M21 14 Q20 9 14 7" stroke={c.leafD} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <Shine cx={24} cy={30} rx={1.6} ry={6} r={-35} />
    </>
  ),
  capsicum: (
    <>
      <path d="M32 18 Q33 11 38 9" stroke={c.leafD} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path
        d="M32 19 C38 16 48 17 50 26 C52 36 48 50 44 54 C41 57 38 54 36 55 C34 58 30 58 28 55 C26 54 23 57 20 54 C16 50 12 36 14 26 C16 17 26 16 32 19Z"
        fill="#4e9a3f"
      />
      <path
        d="M32 21 C29 32 29 46 32 56 M24 22 C21 32 21 44 24 54 M40 22 C43 32 43 44 40 54"
        stroke="#3a7a30"
        strokeWidth="1.8"
        fill="none"
        opacity=".55"
      />
      <path d="M24 17 C28 22 36 22 40 17 C37 15 27 15 24 17Z" fill={c.leafD} />
      <Shine cx={21} cy={32} rx={2} ry={6} r={0} />
    </>
  ),
  brinjal: (
    <>
      <path
        d="M38 22 C52 26 56 44 47 53 C38 62 22 58 20 46 C19 40 24 36 27 30 C30 24 32 20 38 22Z"
        fill={c.purple}
      />
      <path d="M50 34 C55 46 50 58 34 58 C46 54 51 46 50 34Z" fill={c.purpleD} />
      <path
        d="M28 27 C28 20 34 15 42 16 C44 20 46 26 41 27 C38 24 34 24 32 29 C30 30 28 30 28 27Z"
        fill={c.leaf}
      />
      <path d="M40 17 Q42 11 47 8" stroke={c.leafD} strokeWidth="3" fill="none" strokeLinecap="round" />
      <Shine cx={28} cy={45} rx={3} ry={7} r={40} />
    </>
  ),
  okra: (
    <>
      <g transform="rotate(-28 26 34)">
        <path d="M22 16 C26 14 30 14 32 16 C33 30 30 46 26 56 C22 46 20 30 22 16Z" fill="#7fae47" />
        <path d="M27 16 C27 30 27 44 26 55" stroke="#5c8b33" strokeWidth="1.4" fill="none" />
        <path d="M21 14 L33 14 L31 18 L23 18Z" fill={c.leafD} />
      </g>
      <g transform="rotate(18 40 34)">
        <path d="M36 16 C40 14 44 14 46 16 C47 30 44 46 40 56 C36 46 34 30 36 16Z" fill="#91bd55" />
        <path d="M41 16 C41 30 41 44 40 55" stroke="#679a3a" strokeWidth="1.4" fill="none" />
        <path d="M35 14 L47 14 L45 18 L37 18Z" fill={c.leafD} />
      </g>
    </>
  ),
  greens: (
    <>
      <path
        d="M32 58 L32 42 M32 58 Q27 48 22 40 M32 58 Q37 48 42 40"
        stroke="#8cae5a"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <Leaf x={22} y={42} r={-30} l={28} w={17} fill={c.leafD} />
      <Leaf x={42} y={42} r={30} l={28} w={17} fill={c.leafD} />
      <Leaf x={32} y={44} r={0} l={34} w={19} fill={c.leaf} />
    </>
  ),
  radish: (
    <>
      <Leaf x={31} y={24} r={-30} l={18} w={10} fill={c.leafD} />
      <Leaf x={33} y={24} r={25} l={20} w={11} />
      <Leaf x={32} y={24} r={0} l={16} w={8} fill={c.leafL} />
      <path
        d="M22 28 C26 24 38 24 42 28 C46 34 40 46 33 56 C32.5 58 31.5 58 31 56 C24 46 18 34 22 28Z"
        fill={c.white}
      />
      <path
        d="M22 28 C26 24 38 24 42 28 C43 31 42 34 40 37 C35 35 29 35 24 37 C22 34 21 31 22 28Z"
        fill={c.pink}
      />
      <path d="M32 57 L32 62" stroke="#d9cdb8" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  carrot: (
    <>
      <path
        d="M32 22 Q28 12 22 8 M32 22 Q32 12 33 5 M32 22 Q37 13 43 10"
        stroke={c.leaf}
        strokeWidth="3.5"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M24 24 C27 21 37 21 40 24 C42 30 37 46 33 57 C32.5 59 31.5 59 31 57 C27 46 22 30 24 24Z"
        fill={c.orange}
      />
      <path
        d="M27 31 L31 31 M33 38 L37 38 M28 44 L31 44"
        stroke={c.orangeD}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </>
  ),
  gourd: (
    <>
      <path d="M32 9 Q35 6 38 7" stroke={c.stem} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path
        d="M32 10 C36 10 37 16 37 22 C37 28 48 34 48 45 C48 54 41 59 32 59 C23 59 16 54 16 45 C16 34 27 28 27 22 C27 16 28 10 32 10Z"
        fill="#a9c96a"
      />
      <path
        d="M37 22 C37 28 48 34 48 45 C48 54 41 59 32 59 C40 54 44 46 41 37 C39 31 37 28 37 22Z"
        fill="#87aa4e"
      />
      <Shine cx={24} cy={44} rx={2.5} ry={7} r={10} />
    </>
  ),
  bittergourd: (
    <>
      <path d="M32 9 Q34 5 38 5" stroke={c.stem} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path
        d="M32 10 C40 14 44 26 43 38 C42 50 36 57 32 60 C28 57 22 50 21 38 C20 26 24 14 32 10Z"
        fill="#5c9a3d"
      />
      {Array.from({ length: 16 }, (_, i) => {
        const row = Math.floor(i / 3);
        const x = 26 + (i % 3) * 6 + (row % 2) * 3 - (row > 3 ? 1 : 0);
        return <ellipse key={i} cx={Math.min(x, 40)} cy={18 + row * 7} rx="1.8" ry="2.8" fill="#82bb5c" />;
      })}
    </>
  ),
  cucumber: (
    <>
      <g transform="rotate(-30 32 34)">
        <rect x="9" y="25" width="46" height="18" rx="9" fill="#4f8a3c" />
        <rect x="12" y="27" width="40" height="6" rx="3" fill="#6aa553" />
        {dots(
          [
            [18, 36],
            [26, 38],
            [34, 36],
            [42, 38],
            [48, 35],
            [22, 31],
            [38, 31],
          ],
          0.9,
          '#cfe3a8',
        )}
        <path d="M9 34 l-4 0" stroke={c.yellowD} strokeWidth="3" strokeLinecap="round" />
      </g>
    </>
  ),
  pod: (
    <>
      <path
        d="M10 22 C20 18 44 30 55 46 C56 49 53 50 51 48 C40 38 22 30 11 27 C8 26 8 23 10 22Z"
        fill="#5e9a3f"
      />
      <path d="M11 27 C22 30 40 38 51 48 C46 50 40 52 34 49 C24 44 15 37 11 27Z" fill="#8cc35e" />
      {dots(
        [
          [18, 31],
          [25, 35],
          [32, 39],
          [39, 43],
          [46, 47],
        ],
        3.6,
        '#a7d46c',
      )}
      {dots(
        [
          [17, 30],
          [24, 34],
          [31, 38],
          [38, 42],
          [45, 46],
        ],
        1.1,
        '#fff',
      )}
      <path d="M10 22 Q6 18 8 13" stroke={c.leafD} strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </>
  ),
  cabbage: (
    <>
      <circle cx="32" cy="36" r="21" fill="#8dbb62" />
      <path d="M14 30 C20 22 30 20 34 26 C28 30 24 40 26 52 C18 50 12 40 14 30Z" fill="#6d9f4a" />
      <path d="M50 30 C46 22 38 20 34 26 C40 30 42 42 40 54 C46 51 52 41 50 30Z" fill="#7aad53" />
      <circle cx="32" cy="38" r="10" fill="#c3df98" />
      <path d="M32 30 L32 46 M26 35 Q32 40 38 35" stroke="#9fc86d" strokeWidth="1.6" fill="none" />
    </>
  ),
  cauliflower: (
    <>
      <Leaf x={22} y={50} r={-55} l={20} w={12} fill={c.leafD} />
      <Leaf x={42} y={50} r={55} l={20} w={12} fill={c.leafD} />
      <Leaf x={32} y={56} r={0} l={10} w={14} fill={c.leaf} vein={false} />
      {[
        [24, 30],
        [32, 26],
        [40, 30],
        [20, 38],
        [28, 36],
        [36, 36],
        [44, 38],
        [26, 44],
        [34, 44],
        [40, 45],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="6.5"
          fill={i % 2 ? '#f6efdc' : '#fbf6e9'}
          stroke="#e6dbc0"
          strokeWidth="1"
        />
      ))}
    </>
  ),
  onion: (
    <>
      <path
        d="M30 24 Q26 12 24 5 M32 23 Q33 12 36 6"
        stroke={c.leaf}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M32 20 C36 26 50 30 50 43 C50 52 42 57 32 57 C22 57 14 52 14 43 C14 30 28 26 32 20Z"
        fill="#b9467a"
      />
      <path
        d="M32 22 C28 32 26 46 32 57 M32 22 C36 32 38 46 32 57"
        stroke="#e286ad"
        strokeWidth="1.5"
        fill="none"
      />
      <path
        d="M28 57 L26 61 M32 57 L32 62 M36 57 L38 61"
        stroke="#d9cdb8"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <Shine cx={21} cy={42} rx={2} ry={6} r={15} />
    </>
  ),
  garlic: (
    <>
      <path d="M32 22 C32 16 31 11 33 7" stroke="#d8ccb2" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path
        d="M32 20 C36 26 50 30 50 42 C50 52 42 57 32 57 C22 57 14 52 14 42 C14 30 28 26 32 20Z"
        fill={c.white}
        stroke="#e3d6bc"
        strokeWidth="1.5"
      />
      <path
        d="M32 22 C26 32 24 46 28 56 M32 22 C38 32 40 46 36 56 M24 30 C18 38 18 48 22 54 M40 30 C46 38 46 48 42 54"
        stroke="#dccdaf"
        strokeWidth="1.5"
        fill="none"
      />
      <path
        d="M26 57 L25 61 M32 57 L32 62 M38 57 L39 61"
        stroke="#c9b893"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </>
  ),
  root: (
    <>
      <path
        d="M12 38 C12 30 20 28 26 32 C28 26 36 24 40 30 C44 24 54 26 53 34 C58 38 54 46 47 45 C44 52 34 50 33 45 C28 50 18 50 18 44 C13 44 12 41 12 38Z"
        fill="#d9a865"
      />
      <path
        d="M18 44 C24 44 30 42 33 45 C34 50 44 52 47 45 C40 47 36 44 33 41 C28 44 22 44 18 44Z"
        fill="#b88648"
        opacity=".6"
      />
      <path
        d="M22 35 l4 1 M36 34 l3 1 M46 36 l3 -1 M28 42 l3 0"
        stroke="#a7783f"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M26 32 Q26 22 30 16 M40 30 Q42 20 46 16"
        stroke={c.leaf}
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  pumpkin: (
    <>
      <path d="M32 19 Q31 12 35 9" stroke={c.leafD} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <ellipse cx="20" cy="39" rx="10" ry="16" fill={c.orangeD} />
      <ellipse cx="44" cy="39" rx="10" ry="16" fill={c.orangeD} />
      <ellipse cx="26" cy="39" rx="10" ry="18" fill={c.orange} />
      <ellipse cx="38" cy="39" rx="10" ry="18" fill={c.orange} />
      <ellipse cx="32" cy="39" rx="8" ry="18" fill="#f5a04a" />
    </>
  ),
  corn: (
    <>
      <path d="M32 6 C42 12 44 30 40 48 L32 58 L24 48 C20 30 22 12 32 6Z" fill={c.yellow} />
      {[14, 20, 26, 32, 38, 44].map((y) => (
        <path key={y} d={`M24 ${y} L40 ${y}`} stroke={c.yellowD} strokeWidth="1.3" />
      ))}
      <path d="M28 8 L28 52 M32 6 L32 56 M36 8 L36 52" stroke={c.yellowD} strokeWidth="1.3" />
      <path d="M32 60 C22 54 14 42 14 26 C20 34 24 42 30 46Z" fill={c.leaf} />
      <path d="M32 60 C42 54 50 42 50 26 C44 34 40 42 34 46Z" fill={c.leafD} />
    </>
  ),
  potato: (
    <>
      <path
        d="M12 34 C10 24 22 18 34 20 C46 22 56 28 54 40 C52 50 40 54 28 52 C18 50 13 44 12 34Z"
        fill="#b5577a"
      />
      <path d="M54 40 C52 50 40 54 28 52 C40 50 50 46 54 36Z" fill="#8e3c5c" />
      {dots(
        [
          [24, 30],
          [38, 28],
          [44, 40],
          [28, 43],
        ],
        1.2,
        '#7a2f4b',
      )}
      <path d="M12 34 Q8 34 6 31" stroke="#8e3c5c" strokeWidth="2" fill="none" strokeLinecap="round" />
      <Shine cx={22} cy={29} rx={2.2} ry={5} r={-60} />
    </>
  ),

  // ---------- Herbs ----------
  basil: (
    <>
      <path d="M32 60 L32 14" stroke="#5c8a3e" strokeWidth="3" strokeLinecap="round" />
      <RoundLeaf x={31} y={50} r={-70} s={1.15} fill={c.leafD} />
      <RoundLeaf x={33} y={50} r={70} s={1.15} fill={c.leafD} />
      <RoundLeaf x={31} y={36} r={-60} s={1.05} />
      <RoundLeaf x={33} y={36} r={60} s={1.05} />
      <RoundLeaf x={31} y={23} r={-40} s={0.85} fill={c.leafL} />
      <RoundLeaf x={33} y={23} r={40} s={0.85} fill={c.leafL} />
      <RoundLeaf x={32} y={15} r={0} s={0.7} fill={c.leafL} />
    </>
  ),
  mint: (
    <>
      <path d="M32 60 L32 12" stroke="#4f7a3a" strokeWidth="3" strokeLinecap="round" />
      <Leaf x={31} y={50} r={-75} l={19} w={11} fill="#3f7a4f" />
      <Leaf x={33} y={50} r={75} l={19} w={11} fill="#3f7a4f" />
      <Leaf x={31} y={36} r={-65} l={17} w={10} fill="#4f9461" />
      <Leaf x={33} y={36} r={65} l={17} w={10} fill="#4f9461" />
      <Leaf x={31} y={22} r={-45} l={13} w={8} fill="#6bb07a" />
      <Leaf x={33} y={22} r={45} l={13} w={8} fill="#6bb07a" />
      <Leaf x={32} y={14} r={0} l={10} w={7} fill="#6bb07a" />
    </>
  ),
  coriander: (
    <>
      <path
        d="M32 60 Q30 40 20 24 M32 60 Q33 38 32 16 M32 60 Q35 40 45 26"
        stroke="#7aa84a"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      {[
        [20, 22],
        [32, 14],
        [45, 24],
        [25, 36],
        [40, 38],
      ].map(([x, y], i) => (
        <g key={i} fill={i % 2 ? c.leaf : '#5d9a46'}>
          <circle cx={x} cy={y} r="5.5" />
          <circle cx={x - 5} cy={y + 3} r="4" />
          <circle cx={x + 5} cy={y + 3} r="4" />
          <circle cx={x - 3} cy={y - 4} r="3.5" />
          <circle cx={x + 3} cy={y - 4} r="3.5" />
        </g>
      ))}
    </>
  ),
  curryleaf: (
    <>
      <path d="M14 56 Q30 40 50 10" stroke="#6c8a3c" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const t = i / 6;
        const x = 18 + t * 30;
        const y = 52 - t * 40;
        return (
          <g key={i}>
            <ellipse
              cx={x - 6}
              cy={y - 3}
              rx="3.2"
              ry="6.5"
              fill={c.leafD}
              transform={`rotate(-70 ${x - 6} ${y - 3})`}
            />
            <ellipse
              cx={x + 4}
              cy={y + 4}
              rx="3.2"
              ry="6.5"
              fill={c.leaf}
              transform={`rotate(-10 ${x + 4} ${y + 4})`}
            />
          </g>
        );
      })}
      <ellipse cx="51" cy="8" rx="3" ry="6" fill={c.leaf} transform="rotate(35 51 8)" />
    </>
  ),
  grass: (
    <>
      <path d="M32 58 C30 40 22 24 12 12 C26 22 33 38 34 58Z" fill="#7fae50" />
      <path d="M32 58 C33 38 38 20 46 6 C42 24 38 40 36 58Z" fill="#5f9440" />
      <path d="M30 58 C28 44 20 34 8 30 C22 32 30 42 33 58Z" fill="#9cc46a" />
      <path d="M34 58 C38 44 46 34 56 30 C44 36 38 46 36 58Z" fill="#6f9e4f" />
      <path d="M31 58 C31 42 30 26 26 8 C32 24 34 42 34 58Z" fill="#8cb85c" />
      <rect x="24" y="54" width="16" height="6" rx="3" fill="#d9c8a0" />
    </>
  ),
  aloe: (
    <>
      <path d="M32 54 C30 40 30 24 32 8 C34 24 34 40 32 54Z" fill="#7aa88a" />
      <path d="M30 54 C24 42 16 32 8 26 C18 28 28 38 34 54Z" fill="#6a9a7c" />
      <path d="M34 54 C40 42 48 32 56 26 C46 28 36 38 30 54Z" fill="#6a9a7c" />
      <path d="M30 55 C22 50 14 48 8 48 C16 44 26 46 34 54Z" fill="#8bbb9b" />
      <path d="M34 55 C42 50 50 48 56 48 C48 44 38 46 30 54Z" fill="#8bbb9b" />
      {dots(
        [
          [32, 20],
          [32, 30],
          [32, 40],
          [20, 34],
          [44, 34],
        ],
        0.9,
        '#e7f2ea',
      )}
    </>
  ),

  // ---------- Flowers ----------
  marigold: (
    <>
      <Leaf x={30} y={50} r={-60} l={16} w={8} fill={c.leafD} />
      <Leaf x={34} y={50} r={60} l={16} w={8} fill={c.leafD} />
      <Petals n={14} cx={32} cy={30} l={32} w={10} fill={c.orangeD} />
      <Petals n={12} cx={32} cy={30} l={25} w={9} fill={c.orange} offset={15} />
      <Petals n={10} cx={32} cy={30} l={16} w={8} fill="#f6a93c" offset={8} />
      <circle cx="32" cy="30" r="5" fill="#f7c75a" />
    </>
  ),
  rose: (
    <>
      <path d="M32 60 L32 42" stroke="#4f7a3a" strokeWidth="3" strokeLinecap="round" />
      <Leaf x={32} y={52} r={-60} l={15} w={9} fill={c.leafD} />
      <Leaf x={32} y={48} r={60} l={15} w={9} />
      <circle cx="32" cy="28" r="17" fill="#d23d55" />
      <path d="M17 24 C18 14 28 10 34 13 C26 14 22 20 21 28Z" fill="#a82640" />
      <path
        d="M32 18 C40 18 44 24 42 30 C40 36 32 38 27 34 C23 30 26 24 32 24 C36 24 37 28 34 30"
        stroke="#a82640"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M47 30 C46 40 38 46 28 44"
        stroke="#a82640"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  hibiscus: (
    <>
      <Leaf x={14} y={54} r={50} l={16} w={9} fill={c.leafD} />
      <Leaf x={50} y={54} r={-50} l={16} w={9} fill={c.leafD} />
      {[0, 72, 144, 216, 288].map((a) => (
        <path
          key={a}
          d="M32 32 C24 24 20 10 30 8 C33 7 35 9 36 10 C44 10 44 22 32 32Z"
          fill="#e0384a"
          transform={`rotate(${a} 32 32)`}
        />
      ))}
      <circle cx="32" cy="32" r="5" fill="#9b1d32" />
      <path d="M32 32 L46 18" stroke="#f3d6a0" strokeWidth="2" strokeLinecap="round" />
      {dots(
        [
          [46, 18],
          [44, 15],
          [48, 20],
          [47, 15],
        ],
        1.5,
        c.yellow,
      )}
    </>
  ),
  jasmine: (
    <>
      <Leaf x={32} y={58} r={-40} l={20} w={11} fill={c.leafD} />
      <Leaf x={32} y={58} r={40} l={20} w={11} />
      {[
        [20, 24, 0.9],
        [42, 22, 1],
        [31, 38, 1.05],
      ].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <Petals n={5} cx={0} cy={0} l={14} w={8} fill={c.white} offset={i * 12} />
          <circle r="2.6" fill="#f2d478" />
        </g>
      ))}
      <ellipse cx="11" cy="42" rx="3" ry="5" fill="#f4ecd8" transform="rotate(-20 11 42)" />
    </>
  ),
  bougainvillea: (
    <>
      <Leaf x={32} y={60} r={-55} l={14} w={8} fill={c.leafD} />
      <Leaf x={32} y={60} r={55} l={14} w={8} />
      {[
        [22, 26],
        [42, 24],
        [32, 42],
      ].map(([x, y], i) => (
        <g key={i}>
          {[0, 120, 240].map((a) => (
            <path
              key={a}
              d={`M${x} ${y} C${x - 9} ${y - 4} ${x - 6} ${y - 15} ${x} ${y - 14} C${x + 6} ${y - 15} ${x + 9} ${y - 4} ${x} ${y}Z`}
              fill={a === 0 ? '#c42f8a' : '#d94ea1'}
              transform={`rotate(${a + i * 20} ${x} ${y})`}
            />
          ))}
          <circle cx={x} cy={y} r="1.8" fill={c.cream} />
        </g>
      ))}
    </>
  ),
  flower: (
    <>
      <path d="M32 60 L32 34" stroke="#4f7a3a" strokeWidth="3" strokeLinecap="round" />
      <Leaf x={32} y={54} r={-55} l={14} w={8} fill={c.leafD} />
      <Leaf x={32} y={50} r={55} l={14} w={8} />
      <Petals n={5} cx={32} cy={26} l={18} w={13} fill={c.pink} />
      <circle cx="32" cy="26" r="5" fill={c.pinkD} />
      <circle cx="32" cy="26" r="2" fill={c.cream} />
    </>
  ),
  chrysanthemum: (
    <>
      <Leaf x={30} y={56} r={-55} l={14} w={8} fill={c.leafD} />
      <Leaf x={34} y={56} r={55} l={14} w={8} />
      <Petals n={20} cx={32} cy={30} l={36} w={4.5} fill="#e9b630" />
      <Petals n={16} cx={32} cy={30} l={25} w={4.5} fill={c.yellow} offset={9} />
      <circle cx="32" cy="30" r="5" fill="#d18e1a" />
    </>
  ),
  sunflower: (
    <>
      <path d="M32 60 L32 40" stroke="#4f7a3a" strokeWidth="3" strokeLinecap="round" />
      <Leaf x={32} y={54} r={-60} l={14} w={9} fill={c.leafD} />
      <Petals n={16} cx={32} cy={28} l={36} w={8} fill={c.yellow} />
      <circle cx="32" cy="28" r="9" fill="#6b4425" />
      {dots(
        [
          [29, 25],
          [35, 25],
          [32, 30],
          [28, 31],
          [36, 31],
        ],
        1,
        '#a5713e',
      )}
    </>
  ),
  lotus: (
    <>
      <path d="M8 50 C20 58 44 58 56 50 C44 54 20 54 8 50Z" fill={c.leaf} />
      <path d="M32 50 C20 46 12 36 12 26 C22 28 30 38 32 50Z" fill="#f0a3bb" />
      <path d="M32 50 C44 46 52 36 52 26 C42 28 34 38 32 50Z" fill="#f0a3bb" />
      <path d="M32 50 C24 40 24 24 32 12 C40 24 40 40 32 50Z" fill={c.pink} />
      <path d="M32 50 C26 44 20 36 21 28 C27 32 31 40 32 50Z" fill="#e8809f" />
      <path d="M32 50 C38 44 44 36 43 28 C37 32 33 40 32 50Z" fill="#e8809f" />
    </>
  ),

  // ---------- Ornamentals and fallbacks ----------
  moneyplant: (
    <>
      <Pot />
      <path
        d="M24 44 C18 36 14 30 10 20 M36 44 C40 34 44 26 50 18 M30 44 C30 34 30 26 32 16"
        stroke="#5c8a3e"
        strokeWidth="2"
        fill="none"
      />
      {[
        [10, 22, -20],
        [17, 33, -40],
        [32, 18, 0],
        [30, 30, -15],
        [48, 20, 25],
        [42, 31, 40],
      ].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path
            d="M0 8 C-9 2 -9 -7 -3 -8 C-1 -8 0 -6 0 -5 C0 -6 1 -8 3 -8 C9 -7 9 2 0 8Z"
            fill={i % 2 ? '#7cb04a' : '#5d9a46'}
          />
          <path d="M-3 -2 Q0 1 3 -3" stroke="#e8f0c0" strokeWidth="1.2" fill="none" opacity=".7" />
        </g>
      ))}
    </>
  ),
  snakeplant: (
    <>
      <path d="M24 45 C20 34 20 18 24 6 C28 18 29 34 28 45Z" fill="#4f7a3a" />
      <path d="M36 45 C35 32 38 18 44 10 C44 24 42 36 40 45Z" fill="#5b8a40" />
      <path d="M30 45 C28 30 30 16 33 4 C36 16 36 30 34 45Z" fill="#3f6b33" />
      <path
        d="M24 12 l2 1 M23 22 l4 1 M23 32 l5 1 M32 12 l2 0 M31 22 l4 0 M31 32 l4 0 M41 18 l2 1 M39 28 l3 1"
        stroke="#a7c98a"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M24 6 C28 18 29 34 28 45 M33 4 C36 16 36 30 34 45"
        stroke={c.yellow}
        strokeWidth="1.2"
        fill="none"
      />
      <Pot />
    </>
  ),
  palm: (
    <>
      <path d="M32 44 L32 22" stroke={c.stem} strokeWidth="2.5" />
      {[-70, -40, -12, 15, 42, 70].map((r, i) => (
        <g key={r} transform={`translate(32 24) rotate(${r})`}>
          <path d="M0 0 C3 -8 3 -16 0 -22 C-3 -16 -3 -8 0 0Z" fill={i % 2 ? c.leaf : c.leafD} />
          <path d="M0 -2 L0 -20" stroke="#fff" strokeOpacity=".3" strokeWidth="1" />
        </g>
      ))}
      <Pot />
    </>
  ),
  cactus: (
    <>
      <rect x="26" y="12" width="12" height="34" rx="6" fill="#5e9a5a" />
      <path d="M26 32 L20 32 C17 32 16 30 16 28 L16 20 C16 17 21 17 21 20 L21 27 L26 27Z" fill="#6fae6a" />
      <path d="M38 26 L44 26 C47 26 48 24 48 22 L48 16 C48 13 43 13 43 16 L43 21 L38 21Z" fill="#6fae6a" />
      <path d="M32 15 L32 44" stroke="#4a8247" strokeWidth="1.2" />
      {dots(
        [
          [29, 20],
          [35, 24],
          [29, 30],
          [35, 34],
          [29, 40],
        ],
        0.9,
        c.cream,
      )}
      <Pot />
    </>
  ),
  fruit: (
    <>
      <path d="M32 19 Q31 13 34 9" stroke={c.stem} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <Leaf x={33} y={13} r={65} l={15} w={9} />
      <circle cx="32" cy="38" r="18" fill="#f0a43a" />
      <path d="M32 20 Q28 38 32 56" stroke="#d88624" strokeWidth="2" fill="none" />
      <ellipse cx="40" cy="34" rx="7" ry="10" fill={c.red} opacity=".28" />
      <Shine cx={23} cy={32} />
    </>
  ),
  veg: (
    <>
      <path d="M8 52 C16 44 48 44 56 52 L56 58 L8 58Z" fill="#a27650" />
      <path d="M32 48 L32 30" stroke="#5c8a3e" strokeWidth="3" strokeLinecap="round" />
      <Leaf x={32} y={32} r={-55} l={22} w={14} fill={c.leafD} />
      <Leaf x={32} y={32} r={55} l={22} w={14} />
      <Leaf x={32} y={30} r={0} l={14} w={9} fill={c.leafL} />
    </>
  ),
  herb: (
    <>
      <path d="M32 60 Q30 36 34 10" stroke="#5c8a3e" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <Leaf x={31} y={50} r={-70} l={16} w={9} fill={c.leafD} />
      <Leaf x={31.5} y={42} r={65} l={16} w={9} />
      <Leaf x={32} y={32} r={-60} l={14} w={8} fill={c.leafD} />
      <Leaf x={33} y={24} r={55} l={13} w={8} />
      <Leaf x={34} y={14} r={-10} l={10} w={7} fill={c.leafL} />
    </>
  ),
  pot: (
    <>
      <Leaf x={32} y={44} r={-50} l={24} w={14} fill={c.leafD} />
      <Leaf x={32} y={44} r={50} l={24} w={14} fill={c.leafD} />
      <Leaf x={32} y={44} r={-15} l={30} w={15} />
      <Leaf x={32} y={44} r={18} l={26} w={13} fill={c.leafL} />
      <Pot />
    </>
  ),
  vine: (
    <>
      <path
        d="M10 56 C20 50 18 38 28 34 C38 30 34 18 44 14 C50 12 54 16 52 20 C50 24 46 22 47 19"
        stroke="#5c8a3e"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
      <Leaf x={17} y={48} r={-40} l={16} w={11} fill={c.leafD} />
      <Leaf x={24} y={38} r={60} l={14} w={10} />
      <Leaf x={34} y={29} r={-30} l={15} w={10} fill={c.leafD} />
      <Leaf x={40} y={18} r={70} l={12} w={9} fill={c.leafL} />
      <path d="M30 34 C26 30 24 32 26 34 C28 36 30 34 28 32" stroke="#7aa84a" strokeWidth="1.5" fill="none" />
    </>
  ),
};

/** Draws the illustration for `art` at any size. Decorative: callers label the plant in text. */
export function PlantArt({ art, size = 44, className }: { art: ArtKey; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {ART[art]}
    </svg>
  );
}
