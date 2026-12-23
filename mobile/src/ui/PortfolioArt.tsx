import { SvgXml } from "react-native-svg";
const PeaksXml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 100" preserveAspectRatio="none">
<defs>
 <linearGradient id="sky"><stop stop-color="#603e2b"/><stop offset=".65" stop-color="#543326"/><stop offset="1" stop-color="#794328"/></linearGradient>
 <radialGradient id="mist"><stop stop-color="#fcb758" stop-opacity=".8"/><stop offset="1" stop-color="#fb9636" stop-opacity="0"/></radialGradient>
 <linearGradient id="fog" x2="0" y2="1"><stop stop-color="#9c5130"/><stop offset="1" stop-color="#f2ac5e"/></linearGradient>
 <linearGradient id="fade" x2="0" y2="1"><stop offset=".74" stop-color="#493628" stop-opacity="0"/><stop offset="1" stop-color="#493628"/></linearGradient>
 <linearGradient id="shade"><stop stop-color="#603e2b"/><stop offset=".55" stop-color="#543326"/><stop offset=".62" stop-color="#543326" stop-opacity=".87"/><stop offset=".76" stop-color="#543326" stop-opacity="0"/></linearGradient>
 <path id="fir" d="M0 0l-2 6 1-1-2 5 1-1-2 5h8L2 9l1 1-2-5 1 1Z"/>
</defs>
<path fill="url(#sky)" d="M0 0h360v100H0z"/>
<ellipse cx="302" cy="61" rx="110" ry="67" fill="url(#mist)"/>
<g fill="none" stroke="#ffc97e" stroke-width=".8" opacity=".75">
 <path d="M219 34h29l5-2h18m44-14h22l4-2h19M230 24h18m63 3h18M201 39h26"/>
 <path d="M259 15q3-1 5 2 1-4 5-4m-20 7q2-1 4 1 1-3 4-3" stroke-width="1.1"/>
</g>
<path fill="#d28a4c" d="M164 81l53-28 6 2 20-13 17 9 25-12 34 12 29-20 12 6v63H164Z"/>
<path fill="url(#fog)" d="M162 98l59-27 23-14 9 2 21-17 6-2 17-19 13 13 4 1 19 17 9 2 18 12v34Z"/>
<path fill="#ffcb79" d="M235 62l18-3 21-17 6-2 17-19-7 14-7 5-4 8-1-5-7 9-4-1-14 11Zm62-41 13 13 4 1 11 11-13-8-3 1-8-9Z"/>
<path fill="#743e28" d="M297 21l4 9 11 14-7-4 10 15-8-5-11-16-4 1ZM288 45l-10 11-12 5 15-4Z"/>
<path fill="#8e5031" d="M176 100l34-22 19-4 21-11 14 3 13 4 26-14 13-3 26-13 18 5v55Z"/>
<path fill="#603824" stroke="#d9924f" stroke-width=".8" d="M130 101l53-18 27-6 19 2 14-4 22 3 46-14 31-11 20-4v54Z"/>
<g fill="#412a20">
 <path d="M158 100l53-14 22-2 13 2 26-4 38-1 50-19v38Z"/>
 <use href="#fir" x="303" y="69"/><use href="#fir" x="309" y="71"/><use href="#fir" x="317" y="65"/><use href="#fir" x="324" y="62"/><use href="#fir" x="329" y="65"/>
 <use href="#fir" transform="translate(336 53) scale(1.6)"/><use href="#fir" x="342" y="58"/><use href="#fir" transform="translate(349 43) scale(2)"/><use href="#fir" transform="translate(357 50) scale(1.6)"/>
</g>
<path d="M0 0h360v100H0z" fill="url(#shade)"/>
<path d="M0 0h360v100H0z" fill="url(#fade)"/>
</svg>`;
export function Peaks() {
  return <SvgXml xml={PeaksXml} width="100%" height="100%" />;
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
const AnalysisXml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 62">
 <defs>
  <linearGradient id="rim" x2="1" y2="1"><stop stop-color="#ffe3a7"/><stop offset=".6" stop-color="#eea453"/><stop offset="1" stop-color="#b76a35"/></linearGradient>
 </defs>
 <g fill="none" stroke="#c99457" stroke-width=".7" opacity=".52">
  <path d="M6 50H96M6 39H96M16 28H96M26 17H96" stroke-dasharray="2 3"/>
  <circle cx="62" cy="32" r="27"/>
 </g>
 <g fill="none" stroke-width="10" transform="rotate(-90 62 32)">
  <circle cx="62" cy="32" r="17" stroke="#ffc87a" stroke-dasharray="29 110"/>
  <circle cx="62" cy="32" r="17" stroke="#c67a40" stroke-dasharray="19 110" stroke-dashoffset="-31"/>
  <circle cx="62" cy="32" r="17" stroke="#f2a956" stroke-dasharray="52.8 110" stroke-dashoffset="-52"/>
 </g>
 <g fill="url(#rim)" stroke="#493628" stroke-width="1.7">
  <rect x="9" y="41" width="7" height="13" rx="2"/><rect x="18" y="35" width="7" height="19" rx="2"/><rect x="27" y="38" width="7" height="16" rx="2"/><rect x="36" y="26" width="7" height="28" rx="2"/>
 </g>
 <path fill="#ffe1a0" d="M28 9q0 6 5 6-5 0-5 6 0-6-5-6 5 0 5-6"/>
</svg>`;
export function Analysis() {
  return <SvgXml xml={AnalysisXml} width="100%" height="100%" />;
}
