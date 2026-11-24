import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW_DIR = path.join(ROOT, "data", "raw");
const OUTPUT = path.join(ROOT, "data", "comics.json");
const TAGS = path.join(ROOT, "data", "tags.json");
const BASE_URL = "https://xkcd.com";

function readArg(name, fallback) { // read arguments passed into it, fallback just in case
    const index = process.argv.indexOf(name);
    return index >= 0 ? Number(process.argv[index + 1]) : fallback;
}

const START = Math.max(1, readArg("--start", 1)); // always be at least 1
const requestedEnd = readArg("--end", NaN); // we will have END later which is why requestedEnd
const CONCURRENCY = Math.max(1, Math.min(5, readArg("--concurrency", 2))); // clamps between 1 and 5
const DELAY_MS = Math.max(0, readArg("--delay", 350)); // maximum allowed refresh time or whatever its called

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)); // pause execution of an async function for some milliseconds

async function fetchJSON(url) { // fetch json and handle errors bc otherwise the thing breaks
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) {
        const error = new Error(`HTTP ${response.status}: ${url}`); // formatting
        error.status = response.status;
        throw error;
    }
    return response.json(); // jSON (lol its so over why do I always code so late at night i need sleep so badly)
}

async function getLatestNumber() { // get number of latest xkcd
    const latest = await fetchJSON(`${BASE_URL}/info.0.json`); // xkcd.com/info.0.json gets info about latest comic
    if (!Number.isInteger(latest.num)) throw new Error("Latest XKCD not a valid integer"); // idk sometimes randall munroe might do something funny and break everything, you just have to be ready for him
    return latest.num;
}

async function loadCached(number) {
    const file = path.join(RAW_DIR, `${number}.json`); // get from stored cache instead of having to redownload it
    if (!existsSync(file)) return undefined; // in case not downloaded yet
    try {
        return JSON.parse(await readFile(file, "utf8"));
    } catch {
        return undefined;
    }
}

async function fetchAndCache(number) { // fetch it and cache it (duh)
    const cached = await loadCached(number);
    if (cached !== undefined) return cached; // if already cached

    const file = path.join(RAW_DIR, `${number}.json`);
    let lastError;

    for (let i = 0; i < 3; i++) {
        try {
            const comic = await fetchJSON(`${BASE_URL}/${number}/info.0.json`); // xkcd.com/ABCD/info.0.json
            await writeFile(file, JSON.stringify(comic), "utf8"); // write to json-formatted text string
            return comic;
        } catch (error) { // in case something goes wrong (I just have these bc networks scare me
            if (error.status === 404) { // not found; in event that somehow we get comic #404, which is just the 404 page
                const missing = { num: number, missing: true }; // missing comic for some reason
                await writeFile(file, JSON.stringify(missing), "utf8"); // keep track of missing comic
                return missing;
            }

            lastError = error; // in case something not 404, retry again
            await sleep(1000 * (i + 1)); // sleep for a bit, like I want to
        }
    }

    console.error(`Failed to get comic #${number}: ${lastError?.message}`); // otherwise it just fails and i never find out
    return null; // in case no comic, be sad
}

await mkdir(RAW_DIR, { recursive: true }); // make the dir (duh)
const latestNumber = await getLatestNumber();
const END = Number.isFinite(requestedEnd) ? Math.min(latestNumber, requestedEnd) : latestNumber; // told you we would have an actual END later

if (START > END) throw new Error(`Invalid range: start ${START} is after end ${END}.`);

let nextNumber = START; // go to next number
let completed = 0;
let failed = 0;
const fetched = [];

async function worker() { // i considered putting this down with the next non-function line but it was too unreadable and this code is already bad enough
    while (true) { // yes yes my comp sci teacher doesn't like these because it's lazy and i shouldn't have to resort to it, but i don't care if it leads to an infinite loop, you will struggle with me
        const number = nextNumber++; // move to next number
        if (number > END) return; // see? happy? end case?

        const comic = await fetchAndCache(number); // get next comic
        if (comic && !comic.missing && comic.img && comic.title) fetched.push(comic); // if we have full comic, add to list
        if (!comic) failed++;

        completed++;
        if (DELAY_MS) await sleep(DELAY_MS); // delay like asked in case network is being mean
    }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker())); // make max allowed workers

// merge rangewith any cached comics outside of it (makes incremental updates to db safer)
const allCached = [];
for (let i = 1; i <= END; i++) {
    const comic = await loadCached(i); // load comic (idek why i'm commenting this code, its readable enough to me right now (he says at 3:00 AM))
    if (comic && !comic.missing && comic.img && comic.title) allCached.push(comic); // if we have full thing
}

allCached.sort((a, b) => a.num - b.num); // sort comics by number in ascending order (bro why is sorting method so complicated why can't it just read my mind
let tags = {};
try {
    tags = JSON.parse(await readFile(TAGS, "utf8"));
} catch {
    // empty so that i can test without having tags file yet
}

const normd = allCached.map((comic) => ({ // normalized all comics to same format
    num: comic.num,
    title: comic.title || comic.safe_title || "",
    alt: comic.alt || "",
    transcript: comic.transcript || "",
    tags: Array.isArray(tags[String(comic.num)]) ? tags[String(comic.num)] : [], // hopefully having tags mean multiple things here doesn't make it all explode
    img: comic.img,
    year: comic.year || "",
    month: comic.month || "",
    day: comic.day || "",
}));

await writeFile(OUTPUT, `${JSON.stringify(normd)}\n`, "utf8"); // write file
console.log(`Wrote ${normd.length} comics (${failed} failed)`);
