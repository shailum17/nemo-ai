export type Mood =
  | "idle"
  | "happy"
  | "excited"
  | "thinking"
  | "listening"
  | "talking"
  | "concerned"
  | "celebrating"
  | "sleepy"
  | "wave";
export function art(
  mood: Mood = "idle",
  blink = false,
  beat = false,
  prefix = "n",
  look = 0,
) {
  const joy = mood === "celebrating" || mood === "excited",
    worried = mood === "concerned",
    wave = mood === "wave" || mood === "listening";
  const smile = joy || (mood === "talking" && beat);
  function eye(x: number) {
    return blink || mood === "sleepy" || (joy && beat)
      ? '<path d="M' +
          (x - 13) +
          " 102q13 " +
          (joy ? -21 : 16) +
          ' 26 0" fill="none" stroke="#392821" stroke-width="5" stroke-linecap="round"/>'
      : '<g transform="translate(' +
          (x + look + (mood === "thinking" ? -4 : 0)) +
          " " +
          (mood === "thinking" ? 95 : 102) +
          ')"><ellipse rx="16" ry="17" fill="url(#eye)"/><ellipse cx="-5" cy="-8" rx="6" ry="4.7" fill="white" transform="rotate(-20)"/><circle cx="8" cy="-3" r="2.3" fill="white"/></g>';
  }
  const svg = `<svg width="300" height="300" viewBox="0 0 300 300" xmlns="http://www.w3.org/2000/svg">
<defs>
<radialGradient id="b" cx="44%" cy="35%" r="69%">
<stop stop-color="#ecfff2"/><stop offset=".43" stop-color="#c4ffea"/><stop offset=".7" stop-color="#72ead3"/><stop offset=".87" stop-color="#3bc3ae"/><stop offset="1" stop-color="#239986"/>
</radialGradient>
<radialGradient id="arm" cx="39%" cy="13%" r="90%"><stop stop-color="#bdfff0"/><stop offset=".59" stop-color="#5addc5"/><stop offset="1" stop-color="#1ea38f"/></radialGradient>
<linearGradient id="eye" x2="0" y2="1"><stop stop-color="#2f211e"/><stop offset=".55" stop-color="#241f1a"/><stop offset="1" stop-color="#895a40"/></linearGradient>
<linearGradient id="gold"><stop stop-color="#fff1a1"/><stop offset=".28" stop-color="#e2911e"/><stop offset=".76" stop-color="#ffc755"/><stop offset="1" stop-color="#ffe699"/></linearGradient>
<radialGradient id="glass"><stop stop-color="#ffbe43"/><stop offset=".7" stop-color="#ffd786"/><stop offset="1" stop-color="#fff6d4" stop-opacity=".75"/></radialGradient>
</defs>
<g transform="translate(0 19)">
<ellipse cx="111" cy="226" rx="22" ry="18" fill="url(#arm)"/><ellipse cx="190" cy="226" rx="22" ry="18" fill="url(#arm)"/>
<path d="M42 145C39 83 87 26 144 25C203 22 257 75 258 142C261 208 219 233 151 233C83 233 45 209 42 145Z" fill="url(#b)"/>
<ellipse cx="102" cy="52" rx="24" ry="7" transform="rotate(-33 102 52)" fill="white" opacity=".58"/>
<ellipse cx="75" cy="77" rx="7" ry="4" transform="rotate(-46 75 77)" fill="white" opacity=".6"/>
<g transform="rotate(${wave ? 5 : -8} 150 111)">
<g fill="#ffae9e" opacity=".79"><ellipse cx="83" cy="126" rx="19" ry="13"/><ellipse cx="217" cy="126" rx="19" ry="13"/></g>
<path d="${worried ? "M93 77q10 1 16-9M190 68q6 10 16 9" : "M97 72q4-6 12-6M191 66q8 0 12 6"}" fill="none" stroke="#27584d" stroke-width="3.7" stroke-linecap="round"/>
${eye(110)}${eye(190)}
${smile ? '<path d="M135 118q15 5 30 0c0 23-30 23-30 0" fill="#402922"/><path d="M140 130q10-9 20 0q-11 10-20 0" fill="#f59486"/>' : mood === "listening" ? '<ellipse cx="150" cy="122" rx="6" ry="7" fill="#492c28"/>' : '<path d="M137 121q13 ' + (worried ? -14 : mood === "thinking" ? 3 : 17) + ' 26 0" stroke="#402922" stroke-width="4.6" stroke-linecap="round" fill="none"/>'}
</g>
${
  wave
    ? `<ellipse cx="52" cy="181" rx="16" ry="26" fill="url(#arm)" transform="rotate(27 52 181)"/><ellipse cx="256" cy="130" rx="17" ry="32" fill="url(#arm)" transform="rotate(${beat ? 19 : 37} 245 150)"/>`
    : `<g transform="rotate(-9 167 183)">
<rect x="114" y="150" width="103" height="79" rx="26" fill="#07695f" opacity=".23"/>
<rect x="117" y="147" width="99" height="78" rx="25" fill="url(#glass)" stroke="#f5ffef" stroke-width="3"/>
${[0, 1, 2, 3].map((i) => '<rect x="125" y="' + (206 - i * 9) + '" width="45" height="10" rx="5" fill="url(#gold)" stroke="#ebac40"/>').join("")}
<circle cx="188" cy="194" r="21" fill="#ffd15c" stroke="#f7b334" stroke-width="3"/>
<rect x="128" y="139" width="78" height="17" rx="6" fill="url(#gold)"/>
<ellipse cx="167" cy="139" rx="38" ry="8" fill="#ffdf75" stroke="#fff4af" stroke-width="2"/>
<rect x="149" y="137" width="36" height="3.3" rx="2" fill="#9d591e"/>
<rect x="143" y="169" width="48" height="42" rx="10" fill="#fff7df"/>
<path d="M174 181c-13-6-20 6-6 8s7 15-8 10m7-22v26" stroke="#dd8747" stroke-width="3.3" stroke-linecap="round" fill="none"/>
<path d="M130 163l-4 5m78-4 4 8" stroke="white" stroke-width="4" stroke-linecap="round"/>
</g>
<ellipse cx="105" cy="186" rx="22" ry="18" fill="url(#arm)" transform="rotate(-10 105 186)"/><ellipse cx="225" cy="167" rx="16" ry="21" fill="url(#arm)"/>`
}
${worried ? '<path d="M236 84q-17 27 0 27t0-27" fill="#4bb5e5"/>' : mood === "thinking" ? [0, 1, 2].map((i) => '<circle cx="' + (218 + 19 * i) + '" cy="' + (32 - i * 5) + '" r="' + (beat && i === 2 ? 8 : 5) + '" fill="#257365"/>').join("") : '<path d="M236 54l8-17m6 27 19-12m-11 25 14 1" stroke="#ffbf38" stroke-width="8" stroke-linecap="round"/>'}
<path d="M31 165q2 10 10 14-8 3-10 14-3-11-10-14 7-4 10-14M52 202l5 8-5 8-5-8Z" fill="#ffc542"/>
${joy ? '<g fill="#ffda66" stroke="#f9a923" stroke-width="3"><circle cx="46" cy="72" r="12"/><circle cx="189" cy="12" r="10"/><circle cx="266" cy="201" r="11"/></g>' : ""}
</g></svg>`;
  return svg
    .replaceAll('id="', 'id="' + prefix)
    .replaceAll("url(#", "url(#" + prefix);
}
