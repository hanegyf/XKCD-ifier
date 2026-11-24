import { requestBlob, blobToDataURL } from "./api.js";
import { decodeHTML } from "./text.js";

export async function replaceImage(image, comic) { // replace image with random XKCD comic
    if (!image?.isConnected || image.dataset.xkcdified === "true") return; // if already xkcdified, don't xkcdify it again

    const comicBlob = await requestBlob(comic.img); // get blob
    if (!comicBlob || !comicBlob.type.startsWith("image/")) {
        throw new Error(`Invalid image response for comic #${comic.num}: ${comicBlob?.type}`);
    }


    const comicDataURL = await blobToDataURL(comicBlob); // get blob
    if (!comicDataURL.startsWith("data:image/")) { 
        throw new Error(`Could not convert comic #${comic.num} into a data URL.`);
    }

    if (!image.isConnected) return; // if currently exists continue

    const title = decodeHTML(comic.title);
    const alt = decodeHTML(comic.alt);
    const description = `XKCD #${comic.num}: ${title} - ${alt}`; // XKCD #NUMBER: TITLE - ALT

    image.dataset.originalSrc = image.getAttribute("src") || ""; // store original source and sourceset
    image.dataset.originalSrcset = image.getAttribute("srcset") || "";
    image.removeAttribute("srcset"); // get rid of all previous information so that it can be copied correctly - worked last time
    image.removeAttribute("sizes");
    image.removeAttribute("width");
    image.removeAttribute("height");

    image.style.width = "auto"; // size it so that all text fits correctly
    image.style.height = "auto";
    image.style.maxWidth = "100%";

    image.addEventListener("load", () => { // TODO: REMOVE AFTER TESTING
        console.info(`[XKCD-ifier] Displayed comic #${comic.num}`);
    }, { once: true });

    image.addEventListener("error", () => { // TODO: REMOVE AFTER TESTING
        console.error(`[XKCD-ifier] Browser could not display comic #${comic.num}`);
    }, { once: true });

    image.src = comicDataURL; // replace image
    image.alt = description;
    image.title = description;

    const link = image.closest("a"); // fix link
    if (link) {
        const comicURL = `https://xkcd.com/${comic.num}/`;
        link.href = comicURL;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.title = description;

        // Use a normal target=_blank link to avoid an extra window.open call
        link.addEventListener("click", (event) => event.stopImmediatePropagation(), true); // otherwise wikipedia opens its image viewer with the old image instead
    }

    const figure = image.closest("figure"); // replace caption for text
    const caption = figure?.querySelector("figcaption");
    if (caption) caption.textContent = description;

    image.dataset.xkcdified = "true";
    image.dataset.xkcdComicNumber = String(comic.num);
}

