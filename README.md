# Chinese Learning

Glums's app for learning Mandarin from the textbook *Easy Steps to Chinese* (Book 2, simplified characters).

Live at https://gluminou.github.io/chinese-learning/

## What's in it

- **Review**: spaced repetition with FSRS (the scheduler Anki uses), three cards per word, each scheduled on its own; every card tests you and grades itself (one tap changes the grade). A new word is shown first, then comes back as a test. *Chinese*: the characters; say it, or pick the meaning out of 4. *English*: the meaning; say it in Chinese, or pick the characters out of 4. Saying and picking take turns each time a card comes back; "🔇 Can't speak now" switches to picking for the session. *Listen*: hear it, pick the meaning. Saying it: one take checks the words (speech recognition) and each syllable's tone (your pitch); ✓ or "said 2, want 3" per syllable, the pitch graph on request, your takes kept on the device (▶ Me, earlier dates). If a device can't recognise words while recording, it remembers and checks the tones only (⚙︎ Settings can try again). Writing the characters after saying the English card is an option. On a computer: 1 2 3 4 pick an answer, Enter goes on.
- **Lesson**: the book's texts with pinyin over the characters (tone colours, both can be switched off), the meaning in English or French, tap a line to hear it, ▶ Play all. The words, the grammar notes and the tone-change rules.
- **The book's recordings**: when a CD track is in the private repo, each text line plays its own cut of it (🎧 book recording); otherwise the device's voice reads. Tracks are fetched with the device's key, kept in the browser cache for offline use, and removed from the device when it has no key. Switch in ⚙︎ Settings.
- **Writing**: every character of the lesson, stroke by stroke, with ▶ Show me. Stroke data comes from the hanzi-writer-data CDN, so it needs the network.
- **Tones**: say a word or a line; the app draws your pitch over the tone shapes (with the 3rd-tone change the book teaches) and estimates the tone of each syllable. For text lines with a recording, the book's own pitch is drawn too (blue dashes). Your voice stays on the device.
- **Exercises**: the book's exercises, made interactive: flags, matching, speaking drills checked with speech recognition, role-play of the dialogues, the substitution tables. The listening exercises wait for the listening scripts (book page 154).

Listening uses the browser's speech recognition (Chrome, Edge, Safari); reading aloud uses the device's Mandarin voice. Best: Microsoft Edge on the computer (Natural voices), a Premium or Enhanced voice on iPhone/iPad.

## Where the lessons are

Not in this public repo. The lessons live in the private repo **Gluminou/chinese-learning-data**, in `content.json`, written into its `data.json` under the key `chinese-learning-content`, and reach devices through `sync.js` once connected with a key. Without a key the app shows only the key screen. Progress (reviews, settings, scores) is saved under `cl.` keys and synced through the same repo.

## Adding a lesson (from photos of the book)

In the private repo, with this repo next to it:

1. Add the lesson to `content.json` and set its `status` to `done` in `book.lessons`.
2. `node ../chinese-learning/tools/check-content.mjs content.json` checks ids, English and French meanings, and that the pinyin is real pinyin with one syllable per character (erhua joins: 一点儿 = `yì diǎnr`).
3. `npm install --no-save pinyin-pro && node ../chinese-learning/tools/crosscheck-pinyin.mjs content.json` gives a second opinion on every syllable. The book writes neutral tones without a mark (`qù guo`, `jiā li`) and keeps 一 (yī) as a number in names: those differences are expected.
4. Recordings: put the CD track in `audio/esc2-NN.mp3` (mono, 64 kb/s: `ffmpeg -i track.mp3 -ac 1 -b:a 64k -map_metadata -1 audio/esc2-NN.mp3`), list it in `book.audio.tracks`, and give each line of the text on that track its `clip` ([start, end] in seconds, found with ffmpeg's silencedetect and checked against the syllables and the pitch). A changed recording gets a new file name, since devices keep tracks in their cache by name.
5. `node ../chinese-learning/tools/content.mjs put content.json data.json chinese-learning-content`, then commit and push the private repo. Its CI checks both steps.

Pinyin is written as printed in the book: one syllable per character, separated by spaces, tone changes of 一 (yī) and 不 (bù) shown, 3rd+3rd not shown (the tone trainer applies it).

## Checks

The CI (`.github/workflows/verification.yml`) runs on every push:

- `node tools/test/test-check.mjs`: the content checker accepts good content and refuses each kind of mistake.
- `node .github/verify.mjs .`: syntax, version in step, the page loads without errors or missing files.
- `node tools/test/e2e.mjs`: every screen opens with the sample content in `tools/test/sample.json`, the key screen is there without a key, no JavaScript error; a text line plays exactly its cut of the sample track (`tone.mp3`) only with a key, the track is cached, and removed once the key is gone.
- `node .github/check-common.mjs .`: the shared files are identical to Gluminou/app-common.

## Versions

```
node tools/release.mjs patch "What changed, in plain words"
```

`patch` for a fix, `minor` for something new on screen, `major` for a rework.

## Libraries

In `vendor/`, unchanged copies: [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) 5.4.2 (MIT) and [hanzi-writer](https://github.com/chanind/hanzi-writer) 3.7.3 (MIT). Stroke data: hanzi-writer-data, from Make Me a Hanzi (Arphic Public License). Flags: flagcdn.com.

## Sync between devices

`sync.js` (the same file in every Gluminou app) copies progress between devices through `data.json` in **Gluminou/chinese-learning-data**. Each person connects once with a fine-grained GitHub key that has **Contents: Read and write** on that repo.

## Icons

`icon-*.png` are drawn by `tools/icons.py` of Gluminou/app-common (a speech bubble with the four tone marks); the drawing is in `tools/icon.py` here until it is added there.
- **What you said**: wherever the app listens to you (speaking exercises, free answers, read aloud, review cards, saying the answer), it writes what it heard in characters with pinyin: the lessons' readings first, then the most common reading of any character (`vendor/pinyin-chars.js`, made by `npm install --no-save pinyin-pro@3.29.5 && node tools/pinyin-table.mjs`; the CI remakes it and checks it's identical).
- **Listening sheets** (tick, choose, match while the CD track plays): checked against the answers from the book's listening scripts (`key`), then the script to read along (`script`: characters, pinyin, English, French). A sheet without a key yet is practice only, with no colour in the exercise list.
- **🎤 is held while you speak**, like a voice message: pressing stops every other sound and starts listening, releasing ends it (no cut-off at a pause while held). A quick tap also works: tap to start, silence or a second tap ends it.
