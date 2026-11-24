import assert from "node:assert/strict";

globalThis.document = {
    createElement() { // text module uses textarea to decode entities, so we need a miniaml DOM stub bc the test only does plain-text terms in Node
        let value = "";
        return {
            set innerHTML(input) { value = String(input ?? ""); }, get value() { return value; }
        };
    }
};

const { buildSearchIndex, rankComics } = await import("../src/matcher.js");
const { assignComics } = await import("../src/assign.js");

const sampleComics = [ // list of test comics that don't exist
    {
        num: 1, // this comic's image doesn't actually exist, but turns out the other ones do
        title: "Quantum Computer",
        alt: "Blah blah blah quantum quantum quantum (it's actually pretty interesting and fun)",
        transcript: "A scientist discusses quantum computing and entanglement.",
        img: "https://imgs.xkcd.com/comics/quantum_computer.png",
        tags: ["physics", "qubits"]
    },
    {
        num: 2,
        title: "Lunch",
        alt: "Someone is hungry and it's me",
        transcript: "A sandwhich falls of a table",
        img: "https://imgs.xkcd.com/comics/lunch.png", // this one's about like the pizza thing i think
        tags: ["food"] // i'm hungry
    },
    {
        num: 3,
        title: "Astronomy",
        alt: "So far away yet so close (idk something deep)",
        transcript: "People with telescopes stargazing",
        img: "https://imgs.xkcd.com/comics/astronomy.png", // think its pretty much the transcript
        tags: ["space", "stars"] // the one place the capitalists haven't gotten to yet?
    }
];

const index = buildSearchIndex(sampleComics);
const results = rankComics({ // rank based on how close they are to my sample quantum computing image - should return 1
    caption: "A quantum computing using qubits",
    imageAlt: "Quantum computing processor",
    imageTitle: "Quantum computer demonstration",
    imageFilename: "quantum computer demo",
    heading: "Quantum Computing",
    nearby: "Quantum computers use quantum bits, known as qubits, to perform calculations"
}, index, 3); // get all 3

assert.ok(results.length > 0, "Expected at least one match"); // should have at least one match (duh)
assert.equal(results[0].comic.num, 1, "Quantum comic first");
if (results.length > 1) {
    assert.ok(results[0].score > results.at(-1).score, "first result higher score than last");
}

const [a, b, c] = sampleComics;
const match = (...scores) => scores.map(([comic, score]) => ({ comic, score }));

// both want a, but second one has nothing else good so first one should settle for b
assert.deepEqual(assignComics([match([a, 0.5], [b, 0.45]), match([a, 0.4], [c, 0.1])]), [b, a], "Best total, not first come first serve");

// same comic is the best for everyone and there's nothing else, so only far apart ones get it
const repeated = assignComics(Array.from({ length: 40 }, () => match([a, 0.5])));
const spots = repeated.flatMap((comic, i) => comic ? [i] : []);
assert.ok(spots.length > 1, "Repeats allowed when far apart");
assert.ok(spots.every((spot, i) => i === 0 || spot - spots[i - 1] >= 15), "Repeats not too close");

assert.deepEqual(assignComics([[], match([a, 0.5])]), [undefined, a], "No matches is fine");
assert.deepEqual(assignComics([]), [], "No images is fine");
