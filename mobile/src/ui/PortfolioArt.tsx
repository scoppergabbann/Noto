import { SvgXml } from "react-native-svg";
const arches = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 100" preserveAspectRatio="none">
<defs><linearGradient id="light" x2=".25" y2="1"><stop stop-color="#FFD092" stop-opacity=".32"/><stop offset="1" stop-color="#FFC584" stop-opacity="0"/></linearGradient></defs>
<g fill="url(#light)">
<path d="M222 100V84A100 100 0 0 1 322 -16H360V100Z"/>
<path d="M250 100V87A82 82 0 0 1 332 5H360V100Z"/>
<path d="M278 100V90A65 65 0 0 1 343 25H360V100Z"/>
<path d="M306 100V93A48 48 0 0 1 354 45H360V100Z"/>
</g></svg>`;
export function WalletArches() {
  return <SvgXml xml={arches} width="100%" height="100%" />;
}
const BarsXml = `<svg viewBox="0 0 160 114" xmlns="http://www.w3.org/2000/svg">
 <defs>
  <linearGradient id="bullion" x2="1" y2=".45">
   <stop stop-color="#bd732e"/><stop offset=".24" stop-color="#ffd783"/><stop offset=".43" stop-color="#fff0bf"/><stop offset=".68" stop-color="#efb759"/><stop offset="1" stop-color="#cd8235"/>
  </linearGradient>
  <linearGradient id="edge"><stop stop-color="#b4641a"/><stop offset=".36" stop-color="#ffcc6b"/><stop offset="1" stop-color="#cd7e25"/></linearGradient>
  <linearGradient id="side"><stop stop-color="#9d5019"/><stop offset=".62" stop-color="#db8a2f"/><stop offset="1" stop-color="#a2561c"/></linearGradient>
  <g id="brick" stroke-linejoin="round" stroke-width=".7">
   <path d="M0 23 4 10 29 19 31 34Z" fill="url(#edge)" stroke="#ffc669"/>
   <path d="M31 34 29 19 73 0 78 12Z" fill="url(#side)" stroke="#db8d35"/>
   <path d="M4 10 48 -8 73 0 29 19Z" fill="url(#bullion)" stroke="#ffe9a8"/>
   <path d="M9 10 48 -5.6 67 .3 29 16Z" fill="none" stroke="#a96220" opacity=".6"/>
   <g transform="matrix(.89 -.36 .87 .3 38 6)" fill="#92511e">
    <path d="M-14 0l4-5 4 5-4 5Z"/><text x="-4" y="3" font-family="sans-serif" font-size="8" font-weight="bold">999.9</text>
   </g>
  </g>
  <path id="glint" d="M0 -8Q1 -1 6 0Q1 1 0 8Q-1 1 -6 0Q-1 -1 0 -8" fill="#fff0bd"/>
 </defs>
 <g stroke="#e6b170" fill="none" stroke-width=".75" opacity=".31">
  <path d="M4 47 99 -5M10 51 109 -3M16 55 120 -2M65 112 169 55M76 112 169 61M87 112 169 67"/>
  <path d="M30 0 159 70M61 0 160 54M92 0 160 37M123 0 160 20M98 109 166 72M109 109 166 78"/>
 </g>
 <path d="M22 75 80 49 145 72 89 100Z" fill="#241109" opacity=".58"/>
 <use href="#brick" x="26" y="47"/>
 <use href="#brick" x="61" y="59"/>
 <use href="#brick" x="44" y="37"/>
 <use href="#glint" x="53" y="29"/><use href="#glint" x="134" y="39" transform="translate(34 10) scale(.75)"/><use href="#glint" x="52" y="87" transform="translate(23 39) scale(.55)"/>
</svg>`;
export function Bars() {
  return <SvgXml xml={BarsXml} width="100%" height="100%" />;
}
const AnalysisXml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 96">
<g fill="none" stroke-width="12" transform="rotate(-55 79 41)">
<circle cx="79" cy="41" r="52" stroke="#e9ad76" opacity=".19" stroke-dasharray="231 100"/>
<circle cx="79" cy="41" r="35" stroke="#ffcf91" opacity=".38" stroke-dasharray="146 80"/>
<circle cx="79" cy="41" r="18" stroke="#ffc692" opacity=".65" stroke-dasharray="55 60"/>
</g></svg>`;
export function Analysis() {
  return <SvgXml xml={AnalysisXml} width="100%" height="100%" />;
}
