import { Resvg } from "@resvg/resvg-js";
import { writeFileSync } from "node:fs";
import { art } from "../src/nemo/art";
for (const [file, pad, bg] of [
  ["icon", 1, "#def9ef"],
  ["adaptive", 0.78, "transparent"],
  ["splash", 1, "transparent"],
] as const) {
  const svg = art()
    .replace(
      "<defs>",
      `<rect width="300" height="300" fill="${bg}"/><g transform="translate(150 150) scale(${pad}) translate(-150 -150)"><defs>`,
    )
    .replace("</svg>", "</g></svg>");
  writeFileSync(
    "assets/" + file + ".png",
    new Resvg(svg, { fitTo: { mode: "width", value: 1024 } }).render().asPng(),
  );
}
