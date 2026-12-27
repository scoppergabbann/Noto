import { SvgXml } from "react-native-svg";
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 165" preserveAspectRatio="xMaxYMax slice">
<defs>
<linearGradient id="n-hill"><stop stop-color="#ad673f" stop-opacity="0"/><stop offset="1" stop-color="#dd9454"/></linearGradient>
<linearGradient id="n-light" x2="0" y2="1"><stop stop-color="#ffda88"/><stop offset="1" stop-color="#ef8c4a"/></linearGradient>
<linearGradient id="n-near"><stop stop-color="#543222" stop-opacity="0"/><stop offset=".76" stop-color="#452a20"/></linearGradient>
</defs>
<circle cx="162" cy="82" r="56" fill="#ffbd7210"/><circle cx="162" cy="82" r="43" fill="#ffbd7219"/><circle cx="162" cy="82" r="29" fill="url(#n-light)"/>
<path d="M95 40q5-1 8 4 2-6 8-7M122 27q4-1 6 3 1-4 6-5" fill="none" stroke="#ffdcb2" stroke-linecap="round" stroke-width="1.3"/>
<path d="M0 130Q72 127 101 108T154 91Q176 89 200 68V170H0" fill="url(#n-hill)"/>
<path d="M0 145C80 143 107 87 149 108S184 102 200 91V170H0" fill="#944c2f" opacity=".72"/>
<path d="M25 165Q76 118 118 121T200 98V174H25" fill="url(#n-hill)"/>
<g fill="#663924"><path d="M164 121v-17h15v17z"/><path d="M159 105l12-10 13 10z"/><path d="M187 115q-7-5-1-27 7 20 1 27M193 113q-6-5 0-20 6 16 0 20"/></g>
<path fill="#ffd388" d="M167 107h3v4h-3zm6 0h3v4h-3z"/>
<path d="M0 161C76 163 82 105 146 124Q167 128 200 105V170H0" fill="url(#n-near)"/>
<path d="M29 168C86 161 84 123 148 135Q172 141 207 115M60 168Q102 131 142 142T211 121M78 170Q105 144 143 151T213 131M97 171Q112 155 146 159T212 143" fill="none" stroke="#e5a96d" stroke-width="1.1" opacity=".58"/>
</svg>`;
export function HomeScene() {
  return <SvgXml xml={artwork} width="100%" height="100%" />;
}
