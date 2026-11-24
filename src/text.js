const STOP_WORDS = new Set([
    "a", "about", "above", "after", "again", "against", "all", "also", "am", "an", "and",
    "any", "are", "as", "at", "be", "because", "been", "before", "being", "below", "between",
    "both", "but", "by", "can", "could", "did", "do", "does", "doing", "down", "during",
    "each", "few", "for", "from", "further", "had", "has", "have", "having", "he", "her",
    "here", "hers", "herself", "him", "himself", "his", "how", "i", "if", "in", "into", "is",
    "it", "its", "itself", "just", "me", "more", "most", "my", "myself", "no", "nor", "not",
    "of", "off", "on", "once", "only", "or", "other", "our", "ours", "ourselves", "out",
    "over", "own", "same", "she", "should", "so", "some", "such", "than", "that", "the",
    "their", "theirs", "them", "themselves", "then", "there", "these", "they", "this", "those",
    "through", "to", "too", "under", "until", "up", "very", "was", "we", "were", "what",
    "when", "where", "which", "while", "who", "whom", "why", "will", "with", "would", "you",
    "your", "yours", "yourself", "yourselves", "image", "images", "photo", "picture", "figure",
    "wikipedia", "wikimedia", "xkcd", "comic", "comics"
]); // words to ignore

export function decodeHTML(value) { // decode html code to get the text out of it
    const textarea = document.createElement("textarea");
    textarea.innerHTML = String(value ?? "");
    return textarea.value;
}

function normalizeToken(token) {
    let word = token.toLocaleLowerCase("en").normalize("NFKD").replace(/[\u0300-\u036f]/g, ""); // normalization form compatability decomopsition, match and remove diacritics

    // plural normlizer bc edge cases (i'm too lazy to expand this, it should be good enough
    if (word.length > 4 && word.endsWith("ies")) {
        word = `${word.slice(0, -3)}y`; //e.g. candy -> candies
    } else if (word.length > 4 && word.endsWith("s") && !word.endsWith("ss") && !word.endsWith("us")) {
        word = word.slice(0, -1);
    }

    return word;
}

export function tokenize(text) {
    const decoded = decodeHTML(text);
    const rawTokens = decoded.match(/[\p{L}\p{N}]+/gu) || []; // match any sequence of one or more alphanumerics
    return rawTokens.map(normalizeToken).filter((word) => word.length > 2 && !STOP_WORDS.has(word)); // convert to normal token and make sure is an actual token
}

function cleanText(element, maxLength=700) {
    if (!element) return ""; // edge case
    return (element.textContent || "").replace(/\s+/g, " ").trim().slice(0, maxLength); // replace consecutive whitespaces with just 1, grab a slice of text in relevant area
}

function getOriginalImageFilename(image) {
    const originalURL = image.dataset.originalSrc || image.currentSrc || image.src || ""; // any one of this sources, whichever exists (don't you love javascript?)

    try {
        const filename = new URL(originalURL, document.baseURI).pathname.split("/").pop() || "";
        return decodeURIComponent(filename).replace(/\.[a-z0-9]{2,5}$/i, "").replace(/\b\d+px-/gi, " ").replace(/[_-]+/g, " "); // i hate regex so much and i hate that i can read this
    } catch {
        return "";
    }
}

export function extractImageContext(image, article) {
    const figure = image.closest("figure") || image.parentElement;
    const captionElement = figure?.querySelector("figcaption");
    const caption = cleanText(captionElement, 500);
    const imageAlt = image.getAttribute("alt") || "";
    const imageTitle = image.getAttribute("title") || "";
    const imageFilename = getOriginalImageFilename(image);

    const textBlocks = Array.from(article.querySelectorAll("p, h2, h3, h4")).filter((element) => !element.contains(image)); // text is all element without image

    const before = []; // all text before image
    const after = []; // all text after image

    for (const element of textBlocks) {
        const relation = element.compareDocumentPosition(image);

        if (relation & Node.DOCUMENT_POSITION_FOLLOWING) { // before
            before.push(element);
        } else if (relation & Node.DOCUMENT_POSITION_PRECEDING) { // after
            after.push(element);
        }
    }

    const isHeading = (element) => /^H[2-4]$/.test(element.tagName); // check if is a header
    const previousHeadingIndex = before.map(isHeading).lastIndexOf(true);
    const nextHeadingIndex = after.findIndex(isHeading);

    const sameSectionBefore = before.slice(previousHeadingIndex + 1);
    const sameSectionAfter = nextHeadingIndex >= 0 ? after.slice(0, nextHeadingIndex) : after;

    const previousParagraphs = sameSectionBefore.filter((element) => element.tagName === "P").slice(-2).map((element) => cleanText(element, 450));
    const nextParagraphs = sameSectionAfter.filter((element) => element.tagName === "P").slice(0, 2).map((element) => cleanText(element, 450));

    const heading = previousHeadingIndex >= 0 ? cleanText(before[previousHeadingIndex], 200) : "";

    return {caption, imageAlt, imageTitle, imageFilename, heading, nearby: [...previousParagraphs, ...nextParagraphs].join(" ").slice(0, 1600)};
}
