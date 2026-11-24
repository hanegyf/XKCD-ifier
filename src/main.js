import comics from "../data/comics.json";
import { buildSearchIndex, rankComics } from "./matcher.js"
import { extractImageContext } from "./text.js";
import { replaceImage } from "./images.js"
import { assignComics } from "./assign.js"

const RANDOM_FALLBACK = true; // just in case
const RANDOM = (items) => items[Math.floor(Math.random() * items.length)]; // i get lazy typing out the whole thing

function isLargeImage(image) { // check if image is large enough
    const dimensions = image.getBoundingClientRect();
    const width = Math.max(image.naturalWidth, dimensions.width, Number(image.getAttribute("width")) || 0); // get largest width from any one of the places it could be stored
    const height = Math.max(image.naturalHeight, dimensions.height, Number(image.getAttribute("height")) || 0); // same for height

    return width > 120 && height > 80; // random boundaries that seem to work pretty well
}

async function processImage(image, comic, unusedComics) { // process one image and send it to be replaced
    if (image.dataset.xkcdified === "true") return; // dont xkcdify something twice

    if (!comic) { // if no selected comic
        if (!RANDOM_FALLBACK || !unusedComics.length) return; // no fallback

        comic = RANDOM(unusedComics);
    }
    await replaceImage(image, comic); // replace the image (i dunno why i'm even commenting this, it adds nothing)
}

async function main() {
    const article = document.querySelector("#mw-content-text .mw-parser-output");
    if (!article || !Array.isArray(comics) || comics.length === 0) { return; } // if no article or comic databse
    const usableComics = comics.filter((comic) => !comic.img.endsWith("/")); // some of the interactive ones don't have an actual image
    const index = buildSearchIndex(usableComics);
    const images = Array.from(article.querySelectorAll("img")).filter((image) => image.dataset.xkcdified !== "true" && isLargeImage(image));

    const matches = images.map((image) => rankComics(extractImageContext(image, article), index, Math.max(50, images.length))); // enough that everyone can get a different one
    const chosen = assignComics(matches);
    const used = new Set(chosen);
    const unusedComics = usableComics.filter((comic) => !used.has(comic)); // for random fallback

    const concurrency = 3; // limit max image downloads at once bc otherwise it gets too slow
    for (let i=0; i<images.length; i+=concurrency) {
        const batch = images.slice(i, i+concurrency); // current batch of images
        await Promise.all(batch.map(async (image, j) => {
            try {
                await processImage(image, chosen[i + j], unusedComics);
            } catch (error) { // one bad comic shouldn't stop the rest of the page
                console.error("[XKCD-ifier]", error);
            }
        }));
    }
}

main();
