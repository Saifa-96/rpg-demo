import { buildCampLight } from "./camp-light/bake.ts";
import { buildCamp } from "./camp-files.ts";
import { parseArgs } from "node:util";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { convertPath } from "./png-to-pix.ts";
import { buildPack, buildStory } from "./traveller.ts";
import { buildAudio } from "./forest-audio.ts";
import { buildRoadside } from "./roadside.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const art = join(root, "art"),
  traveller = join(art, "actors/traveller");
const usage =
  "png-to-pix <source> <target> [--force] | traveller-pack | traveller-story | roadside [--reference <npc-dir>] | forest-audio | camp-light [--out <review-dir>] | camp-layout <input.json> --out <dir> (generators accept --out <dir>)";
try {
  const {
    positionals: [command, ...args],
    values,
  } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: "string" },
      reference: { type: "string" },
      force: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) console.log(usage);
  else if (command === "png-to-pix" && args.length === 2)
    console.log(`${convertPath(args[0], args[1], values.force)} PNG → ${args[1]}`);
  else if (command === "camp-layout" && args.length === 1 && values.out)
    buildCamp(args[0], values.out);
  else {
    if (args.length) throw new Error(usage);
    const out = (name: string) => (values.out ? resolve(values.out) : join(art, name));
    switch (command) {
      case "traveller-pack":
        buildPack(traveller, out("actors/traveller/pocket"));
        break;
      case "traveller-story":
        buildStory(art, out("actors/traveller/story"));
        break;
      case "camp-light":
        buildCampLight(art, resolve(values.out ?? join(root, "local-review/第一幕白模")));
        break;
      case "forest-audio":
        buildAudio(out("audio/forest"));
        break;
      case "roadside":
        buildRoadside(
          values.reference ?? join(root, ".local-references/eastward/资源/anim/npc"),
          out("actors/roadside"),
        );
        break;
      default:
        throw new Error(usage);
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
