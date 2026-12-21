import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { color } from "../ui/theme";

export function Horizon() {
  return (
    <Svg
      accessible={false}
      width="100%"
      height="100%"
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMax slice"
    >
      <Defs>
        <LinearGradient id="dawn" x1="0" y1="0" x2="0" y2="1">
          <Stop stopColor="#412619" />
          <Stop offset="0.6" stopColor="#764323" />
          <Stop offset="1" stopColor="#392116" />
        </LinearGradient>
        <LinearGradient id="light" x1="0" y1="0" x2="0.35" y2="1">
          <Stop stopColor="#FFC475" />
          <Stop offset="1" stopColor="#B75B25" />
        </LinearGradient>
        <LinearGradient id="ridge" x1="0" y1="0" x2="1" y2="0">
          <Stop stopColor="#985122" />
          <Stop offset="0.5" stopColor="#FFCE82" />
          <Stop offset="1" stopColor="#A85524" />
        </LinearGradient>
      </Defs>
      <Rect width="400" height="300" fill="url(#dawn)" />
      <G stroke="#FFC67E" strokeWidth="2" strokeLinecap="round">
        {Array.from({ length: 11 }, (_, i) => (
          <Path
            key={i}
            d={i % 2 ? "M200 13V60" : "M200 26V58"}
            transform={"rotate(" + (i - 5) * 15 + " 200 143)"}
          />
        ))}
        <Circle cx="200" cy="143" r="60" fill="url(#light)" stroke="#FFE4B7" />
      </G>
      <Path
        d="M0 145C82 110 130 175 211 164S343 109 400 117V300H0Z"
        fill="#5C331E"
        stroke="url(#ridge)"
        strokeWidth="1.4"
      />
      <Path
        d="M0 186C101 145 135 226 211 175S328 134 400 155V300H0Z"
        fill="#382015"
        stroke="url(#ridge)"
        strokeWidth="1.6"
      />
      {Array.from({ length: 12 }, (_, i) => (
        <Path
          key={i}
          d={`M-5 ${193 + i * 8}C100 ${148 + i * 9} 143 ${236 + i * 5} 222 ${178 + i * 9}S340 ${144 + i * 9} 410 ${166 + i * 8}`}
          fill="none"
          stroke="url(#ridge)"
          strokeWidth={i % 4 === 0 ? 1.25 : 0.7}
        />
      ))}
      <Path d="M-2 304V281Q191 205 402 281V304Z" fill={color.ivory} />
    </Svg>
  );
}
