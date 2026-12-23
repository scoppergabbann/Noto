import { SvgXml } from "react-native-svg";
const skyline = `<svg viewBox="0 0 160 112" xmlns="http://www.w3.org/2000/svg" >
 <defs>
  <linearGradient id="tower" x2="0" y2="1"><stop stop-color="#db995c"/><stop offset="1" stop-color="#85502a"/></linearGradient>
  <linearGradient id="haze" x2="0" y2="1"><stop offset=".68" stop-color="white"/><stop offset="1"/></linearGradient>
  <mask id="fadeCity"><rect width="160" height="112" fill="url(#haze)"/></mask>
  <pattern id="windows" width="5" height="6" patternUnits="userSpaceOnUse"><rect width="2" height="3" fill="#ffdc94" opacity=".72"/></pattern>
 </defs>
 <g mask="url(#fadeCity)">
  <path d="M18 23H160M18 48H160M18 73H160M35 9V100M65 9V100M95 9V100M125 9V100M155 9V100" fill="none" stroke="#ffd193" stroke-width=".5" opacity=".23"/>
  <path fill="#935c36" opacity=".63" d="M14 111V83H24V62H35V80H52V53H62V72H75V44H85V64H99V38H113V61H139V42H153V67H160V111Z"/>
  <path fill="url(#tower)" d="M32 111V71L49 64V111M61 111V58H66V52H76V58H81V111M97 111V46L116 35V111M130 111V61H148V111"/>
  <path fill="#693e27" d="M49 64L56 69V111H49M81 58L87 63V111H81M116 35L124 43V111H116M148 61L155 67V111H148"/>
  <path d="M71 52V42M111 38V27M135 61V55H142V61" stroke="#db995c" fill="none"/>
  <path fill="url(#windows)" d="M35 74H47V103H35ZM65 61H78V105H65ZM100 48L113 41V105H100ZM133 65H146V105H133Z"/>
  <path fill="#56331f" d="M15 110V94H29V88H42V98H57V85H70V95H87V76H104V93H114V83H130V97H144V82H160V111Z"/>
  <path d="M15 70L44 47L60 53L87 28L103 34L133 13" fill="none" stroke="#ffcb79" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
  <g fill="#ffe1a1"><circle cx="44" cy="47" r="2.4"/><circle cx="87" cy="28" r="2.4"/><circle cx="133" cy="13" r="3.5"/></g>
  <circle cx="133" cy="13" r="7" stroke="#ffcb79" fill="none" opacity=".5"/>
 </g>
</svg>`;
export function IdxSkyline() {
  return <SvgXml xml={skyline} width="100%" height="100%" />;
}
