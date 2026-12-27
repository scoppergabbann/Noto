import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { color } from "./theme";

const pie = "M10 3a9 9 0 1 0 11 11H10ZM14 2v8h8a9 9 0 0 0-8-8Z";
const paths = {
  cloud:"M6 18a5 5 0 0 1-.9-9.9A7 7 0 0 1 18.7 9 4.5 4.5 0 0 1 18 18H6Z",
  shield:"M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5L12 2Zm-3.5 9 2.5 2.5L16 9",
  globe:"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2C6 7 6 17 12 22 18 17 18 7 12 2Z",
  bell:"M9 20q3 4 6 0M4 17c3-3 2-5 2-8a6 6 0 0 1 12 0c0 3-1 5 2 8H4Z",
  scan: "M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M3 12h18M8 8h8M8 16h5",
  camera: "M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 0-8 0 4 4 0 0 0 8 0",
  gallery: "M3 4h18v16H3ZM3 16l5-5 5 5 3-3 5 5M16 8h.1",
  gold: "M3 15l3-6 10-4 5 6-3 6-10 3zM3 15l5 1 13-5M8 16v4M6 9l6 3 4-7",
  bank: "M2 9 12 3l10 6H2ZM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20",
  cashAccount: "M2 5h20v14H2zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 12h.1M19 12h.1",
  asset: "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10",
  next: "m9 5 7 7-7 7",
  calendar: "M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5",
  search: "M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 5 6",
  filter:
    "M3 7h9m5 0h4M3 17h4m5 0h9M12 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0ZM7 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z",
  star: "m12 2 3 6.5 7 1-5 5 1 7-6-3.4-6 3.4 1-7-5-5 7-1Z",
  edit: "m4 16 13-13 4 4-13 13-5 1zM14 6l4 4",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6M12 7v.2",
  refresh: "M20 9a8.5 8.5 0 1 0 0 6M20 4v5h-5",
  home: "M3 11q0-1 .8-1.7l7-6a1.8 1.8 0 0 1 2.4 0l7 6Q21 10 21 11v8a2 2 0 0 1-2 2h-4v-6a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v6H5a2 2 0 0 1-2-2Z",
  activity: "M5 20v-7M12 20V4M19 20V9",
  wallet:
    "M4 6l13-3v3M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM21 11h-5a2.5 2.5 0 0 0 0 5h5",
  insights: pie,
  plus: "M3 12h18M12 3v18",
  close: "m5 5 14 14M5 19 19 5",
  down: "m6 9 6 6 6-6",
  back: "m15 5-7 7 7 7",
  income: "M20 4 4 20M4 9v11h11",
  expense: "M4 20 20 4M9 4h11v11",
  transfer: "M3 7h17l-4-4m4 4-4 4M21 17H4l4 4m-4-4 4-4",
  investment: "M3 20h18M5 16v-2m6 2v-5m6 5v-3M3 10l6-6 5 4 7-6m-6 0h6v6",
  allocation: "M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l6-6M17 7V4l3-2v3h3l-3 3h-3Z",
  payment: "M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 10h20M6 15h4",
  lock: "M7 10V7a5 5 0 0 1 10 0v3M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM12 14v3",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  hidden:
    "M3 3l18 18M9 5.5a10 10 0 0 1 3-.5c6 0 10 7 10 7s-1 2-3 3.5M5.5 7.5C3 9.5 2 12 2 12s4 7 10 7c1.8 0 3.2-.4 4.6-1.2M10 10a3 3 0 0 0 4 4",
  erase: "M9 5h12v14H9l-7-7ZM12 9l6 6m0-6-6 6",
  coffee:
    "M3 10h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 11h2a3 3 0 0 1 0 6h-2M8 7c2-2-2-3 0-5m4 5c2-2-2-3 0-5",
  food: "M4 3v5a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 0-5 5-5 10h5V3v18",
  transport: "M3 16v-5l3-6h12l3 6v7H3ZM3 11h18M6 14h2m8 0h2M5 18v2m14-2v2",
  other: "M4 12h1m6.5 0h1m6.5 0h1",
  salary: "M3 7h18v13H3ZM8 7V4h8v3M3 12h18m-9 0v2",
  gift: "M3 8h18v4H3ZM5 12v9h14v-9M12 8v13M12 8C4 8 4 2 8 2c3 0 4 6 4 6s1-6 4-6c4 0 4 6-4 6Z",
  bonus: "m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z",
  check: "m4 12 5 5L20 6",
};

export type SymbolName = keyof typeof paths;
export function Icon({
  name,
  size = 23,
  tint = color.ink,
  active = false,
}: {
  name: SymbolName;
  size?: number;
  tint?: string;
  active?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d={paths[name]}
        fill={active && name === "home" ? tint : "none"}
        stroke={tint}
        strokeWidth={active ? 2.5 : 1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const ridges = [
  "M78 107C130 107 159 91 188 86S231 57 260 65S313 43 355 53",
  "M90 107C151 104 169 77 213 84S275 48 355 63",
  "M111 108C162 99 181 75 213 88S310 50 355 72",
  "M128 109C171 99 179 82 218 93S303 57 355 80",
  "M149 109C177 94 195 87 222 99S309 62 355 90",
  "M169 109C191 96 195 95 228 104S303 67 355 99",
];

export function Sunrise({ base = color.coffee }: { base?: string } = {}) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 350 110"
      preserveAspectRatio="none"
      accessible={false}
    >
      <Defs>
        <LinearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
          <Stop stopColor="#F1AC60" />
          <Stop offset="1" stopColor="#BE6C32" />
        </LinearGradient>
        <LinearGradient id="horizon" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop stopColor="#D98442" stopOpacity="0" />
          <Stop offset="0.58" stopColor="#F5B661" stopOpacity="0.2" />
          <Stop offset="0.76" stopColor="#F5B661" />
          <Stop offset="1" stopColor="#CD7D3D" />
        </LinearGradient>
        <LinearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop stopColor="#A55C31" stopOpacity={0.24} />
          <Stop offset="1" stopColor="#A55C31" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="350" height="110" fill="url(#sky)" />
      <G stroke="#F8BC72" strokeLinecap="round" strokeWidth="1" transform="translate(0 5)">
        {Array.from({ length: 11 }, (_, i) => (
          <Path key={i} d="M293 7V26" transform={`rotate(${(i - 5) * 15} 293 56)`} />
        ))}
        <Circle cx={293} cy={56} r={23} fill="url(#sun)" />
      </G>
      <Path d={ridges[0] + "V110H78Z"} fill={base} />
      {ridges.map((d, i) => (
        <Path key={d} d={d} fill="none" stroke="url(#horizon)" strokeWidth={i === 0 ? 1.2 : 0.8} />
      ))}
    </Svg>
  );
}
