import { tokenize } from "./text.js"

const DOCUMENT_FIELD_WEIGHTS = { // weight of each thing in the document when matching
    title: 3.0,
    alt: 2.4,
    transcript: 1.0,
    filename: 0.6,
    tags: 2.8
};

const QUERY_FIELD_WEIGHTS = {
    caption: 4.0,
    imageAlt: 3.0,
    imageTitle: 1.8,
    imageFilename: 2.0,
    heading: 1.5,
    nearby: 1.0
};

function addWeightedTokens(target, text, weight) { // convert tokens to weighted ones
    for (const token of tokenize(text)) {
        target.set(token, (target.get(token) || 0) + weight); // set target weight for each token
    }
}

function comicFieldTerms(comic) { // get field terms for comic
    const filename = String(comic.img || "").split("/").pop() || ""; // get file name
    return {
        title: comic.title || "",
        alt: comic.alt || "",
        transcript: comic.transcript || "",
        filename: filename.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_-]+/g, " "), // convert filenames to url
        tags: Array.isArray(comic.tags) ? comic.tags.join(" ") : ""
    };
}

export function buildSearchIndex(comics) { // build the relevant xkcd search index based on TF-IDF
    const validComics = comics.filter((comic) => comic && comic.num && comic.img && comic.title);
    const documents = validComics.map((comic) => {
        const fields = comicFieldTerms(comic);
        const weightedCounts = new Map();

        for (const [field, weight] of Object.entries(DOCUMENT_FIELD_WEIGHTS)) {
            const fieldCounts = new Map();
            for (const token of tokenize(fields[field])) {
                fieldCounts.set(token, (fieldCounts.get(token) || 0) + 1); // at least 1 field
            }

            for (const [token, count] of fieldCounts) {
                weightedCounts.set(token, (weightedCounts.get(token) || 0) + weight * count);
            }
        }

        return { comic, weightedCounts, vector: new Map(), norm: 0 };
    });

    const documentFrequency = new Map();

    for (const document of documents) {
        for (const token of document.weightedCounts.keys()) {
            documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
        }
    }

    const documentCount = documents.length;
    const idf = new Map(); // inverse document frequency

    for (const [token, frequency] of documentFrequency) {
        idf.set(token, Math.log(1 + (documentCount + 1) / (frequency + 1)));
    }

    for (const document of documents) {
        let squaredNorm = 0;

        for (const [token, weightedFrequency] of document.weightedCounts) {
            const tf = 1 + Math.log(weightedFrequency); // term frequency
            const value = tf * idf.get(token); // td-idf is td * idf
            document.vector.set(token, value); // assign a vector to do cosine similarity with later
            squaredNorm += value * value; // normalizing later
        }

        document.norm = Math.sqrt(squaredNorm) || 1;
    }

    return { documents, idf, documentCount };
}

export function rankComics(context, index, limit = 5) {
    if (!index || !index.documentCount) return [];

    const queryCounts = new Map();
    for (const [field, weight] of Object.entries(QUERY_FIELD_WEIGHTS)) {
        addWeightedTokens(queryCounts, context[field] || "", weight); // add weights to these tokens
    }

    if (!queryCounts.size) return []; // if no query counts return no things to rank

    const queryVector = new Map();
    let querySquaredNorm = 0;

    for (const [token, weightedFrequency] of queryCounts) {
        const inverseFrequency = index.idf.get(token);
        if (!inverseFrequency) continue; // no idf for this token

        const value = (1 + Math.log(weightedFrequency)) * inverseFrequency;
        queryVector.set(token, value);
        querySquaredNorm += value * value;
    }

    const queryNorm = Math.sqrt(querySquaredNorm);
    if (!queryNorm) return [];

    const results = [];

    for (const document of index.documents) { // do cosine similarity
        let dotProduct = 0;
        for (const [token, queryValue] of queryVector) {
            const documentValue = document.vector.get(token);
            if (documentValue) dotProduct += queryValue * documentValue; // add this to dot dotProduct
        }

        const score = dotProduct / (queryNorm * document.norm); // normalized dot dotProduct
        if (score > 0) {
            results.push({ comic: document.comic, score }); // if it is at least kind of similar
        }
    }

    return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
