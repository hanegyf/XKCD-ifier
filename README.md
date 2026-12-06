# Relevant XKCD

A userscript that swaps the pictures on wikipedia articles with relevant XKCD comics; it picks using TD-IDF similarity (Term frequency-inverse document frequency weights, before using cosine similarity) by taking in the surrounding context of each image. If nothing matches well enough, it'll just grab a comic you haven't seen on the page yet. Also, it won't replace images that are too small, because comics should be readable and otherwise it makes it hard to read and all that.

I made this because Wikidia can often feel a bit boring, and the articles become more fun when you have to guess what the original images were there for. Also, because XKCD has a comic for everything, they would be the perfect database for this.

| before | after |
|---|---|
| ![before](screenshots/before.png) | ![after](screenshots/after.png) |


## Install

1. Get a userscript manager. [Violentmonkey](https://violentmonkey.github.io/) is free and open source. Tampermonkey works too.
2. Chromium People: Right click the manager's icon, hit *Manage Extension*, and turn on **Allow user scripts**. If yoou skip this, the script will fail without telling you. Older Chrome wants developer mode on at `chrome://extensions` instead. Firefox-based stuff doesn't need anything special.
3. Click [this link](https://raw.githubusercontent.com/hanegyf/RelevantXKCD/main/dist/xkcd-ifier.user.js) and press install.

## Try it

Open any wikipedia page, such as the one on [Quantum Computing](https://en.wikipedia.org/wiki/Quantum_Computing) and give it a second. Tiny images, like the icons, flags, etc all get left alone.

The first time you run it, your manager might ask about letting it connect to xkcd.com, because it needs to download the comics. Approve this - it'll only talk to xkcd.com and imgs.xkcd.com

## How it works
All (at the time of this commit) 3333 xkcd comics (title, alt text, transcript) are baked into the script, so it doesn't need to search anything else online. For each image on the page, it grabs the caption, alt text, file anme, nearest heading, and surrounding text, and then scores every comic against that using TD-IDF, with title and alt text weighted heavier than the transcript (bc I felt like it and it's more fun that way, even though it probably is less accurate :D). Then, a Hungarian algorithm (aka Kuhn-Munkres algorithm bc Hungarian doesn't feel that specific) assigns comics to images so the same one doesn't show up twice on a page (and not again within 15 images if it has to repeat because nothing else matches).

The annoying part of this was that Wikipedia doesn't let you point an `<img>` at a picture on another site, and so my initial attempts got blocked. The script instead downloads each comic via `GM_xmlhttpRequest`, which isn't subject to blocking, turns it into a data URL, and sets that as the image source. I also had to make a click handler so that clicking on the image takes you to the real comic instead of opening the wikipedia image viewer.

## Building it yourself

Requires Node.

```
npm install
npm run build
```

That bundles `src/` and `data/comics.json` into `dist/xkcd-ifier.user.js` with esbuild. `npm run dev` rebuilds when you save, and `npm test` runs the matcher tests.

`data/comics.json` is made by `npm run build:database`, which pulls from the xkcd JSON API into `data/raw/` first. It's slow so that we don't get rate limited, and it takes a while the first time, so the file in the repo is already full so that you don't have to redo it.

## Known issues

- Only Wikipedia for now, as the code works just for Wikipedia's article layout.
- The script fiel is about 2MB because of the comic database (I probably could compress it in some way, but...)
- Matches for vague images are often incorrect or a coin flip.

Comics belong to Randal Munroe, [xkcd.com](https://xkcd.com), CC BY-NC 2.5. Read his comics! They're good!
