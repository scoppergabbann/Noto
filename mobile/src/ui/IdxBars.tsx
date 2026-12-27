import { SvgXml } from "react-native-svg";
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110" preserveAspectRatio="none"><defs><linearGradient id="gold08" x2="0" y2="1"><stop stop-color="#f3b675" stop-opacity=".46"/><stop offset="1" stop-color="#f3b675" stop-opacity="0"/></linearGradient></defs><g fill="url(#gold08)" transform="skewY(-15)"><rect x="5" y="80" width="24" height="45" rx="6"/><rect x="39" y="56" width="24" height="77" rx="6"/><rect x="73" y="70" width="24" height="64" rx="6"/><rect x="107" y="37" width="24" height="102" rx="6"/></g></svg>`;
export function IdxBars() {
  return <SvgXml xml={artwork} width="100%" height="100%" />;
}
