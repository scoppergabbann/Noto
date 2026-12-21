import Svg, { Defs, G, LinearGradient, Path, Stop } from "react-native-svg";

// A small poured ingot. Repeat the same facets for the three-bar stack.
function Ingot({ x, y }: { x: number; y: number }) {
  return (
    <G transform={"translate(" + x + " " + y + ")"}>
      <Path d="M2 36L41 18L78 25L42 45Z" fill="#412113" opacity={0.28} />
      <Path
        d="M7 21L41 6L70 10L76 27L41 43L1 37Z"
        fill="url(#edgeGold)"
        stroke="#915119"
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <Path
        d="M7 21L36 25L41 43L1 37Z"
        fill="url(#faceGold)"
        stroke="#F6C16F"
        strokeLinejoin="round"
      />
      <Path
        d="M7 21L41 6L70 10L36 25Z"
        fill="url(#topGold)"
        stroke="#FFF0B2"
        strokeWidth={1.15}
        strokeLinejoin="round"
      />
      <Path d="M17 19L41 9L58 11.5L35 21.6Z" fill="none" stroke="#BB751C" opacity={0.48} />
      <Path d="M36 25L41 42" stroke="#FFE59A" strokeWidth={1.3} />
    </G>
  );
}
export function GoldBars({ single = false, width = 100 }: { single?: boolean; width?: number }) {
  return (
    <Svg
      width={width}
      height={width * 0.66}
      viewBox={single ? "-3 0 83 51" : "0 0 125 80"}
      accessible={false}
    >
      <Defs>
        <LinearGradient id="topGold" x1="0%" y1="0%" x2="100%" y2="50%">
          <Stop stopColor="#D28C21" />
          <Stop offset={0.5} stopColor="#FFF4BA" />
          <Stop offset={1} stopColor="#F7BA46" />
        </LinearGradient>
        <LinearGradient id="faceGold" x1="0%" y1="0%" x2="100%" y2="35%">
          <Stop stopColor="#CD7B19" />
          <Stop offset={0.55} stopColor="#FFDF83" />
          <Stop offset={1} stopColor="#E5992F" />
        </LinearGradient>
        <LinearGradient id="edgeGold" x1="0%" y1="0%" x2="95%" y2="100%">
          <Stop stopColor="#FFD268" />
          <Stop offset={0.7} stopColor="#B56A19" />
          <Stop offset={1} stopColor="#824212" />
        </LinearGradient>
      </Defs>
      {single ? (
        <Ingot x={0} y={0} />
      ) : (
        <>
          <Ingot x={3} y={22} />
          <Ingot x={44} y={29} />
          <Ingot x={24} y={3} />
        </>
      )}
    </Svg>
  );
}
