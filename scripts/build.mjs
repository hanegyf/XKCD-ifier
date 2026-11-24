import { build } from "esbuild"; // to build the source files (for ppl who don't know js like past me)
import { mkdir, readFile, writeFile } from "node:fs/promises"; // self explanatory
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."); // get root directory
const HEADER = path.join(ROOT, "src", "userscript-header.txt"); // get heder file
const ENTRY = path.join(ROOT, "src", "main.js"); // entry file
const DIST = path.join(ROOT, "dist");
const OUTPUT = path.join(DIST, "xkcd-ifier.user.js");

await mkdir(DIST, { recursive: true });

async function bundle() {
    const header = await readFile(HEADER, "utf-8");
    const result = await build({ // build the code and bundle it (TODO: F
        entryPoints: [ENTRY],
        bundle: true,
        format: "iife",
        platform: "browser",
        target: ["firefox115"],
        write: false,
        legalComments: "none"
    });

    await writeFile(OUTPUT, `${header.trim()}\n\n${result.outputFiles[0].text}`, "utf8");
}

const watch = process.argv.includes("--watch"); // run persistently, update in background
if (watch) {
    const context = await (await import("esbuild")).context({
        entryPoints: [ENTRY],
        bundle: true,
        format: "iife",
        platform: "browser",
        target: ["firefox115"],
        write: false,
        legalComments: "none",
        plugins: [{
            name: "userscript-header-output",
            setup(buildContext) {
                buildContext.onEnd(async (results) => {
                    if (results.errors.length) return; // if any errors
                    const header = await readFile(HEADER, "utf8");
                    await writeFile(OUTPUT, `${header.trim()}\n\n${results.outputFiles[0].text}`, "utf8");
                });
            }
        }]
    });
    await context.watch();
} else {
    await bundle();
}

