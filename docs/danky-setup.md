# /dankydanky

A private birthday page: a 3D walk through photos and clips, a cake, a hug and a letter. Nothing personal lives in this repository. The photos, words on the backs, letter and his word are all added in the editor.

## Settings

None to add. It uses what `/letter` already has: `DATABASE_URL`, the Blob store, `LETTER_KEY`, `LETTER_SESSION_SECRET` and `LETTER_PASSWORD`. Set `DANKY_EDIT_PASSWORD` if the editor should have a password of its own. Tables (`danky_*`) are made on first use.

## Filling it in

1. Open `/dankydanky/edit` on a computer, in Chrome or Edge, and sign in.
2. Set Danky's word: at least 4 characters. Capitals and spaces don't matter.
3. Drop in photos and clips, up to 36. Clips keep their first 30 seconds, and each takes about as long as it plays.
4. Drag them into order. The first 4 hang on the washing line, the next 15 are the bridge, and the rest float beside it.
5. Write on the backs, and write the letter. It saves by itself.
6. Pick when it opens. Before then, his word only tells him the date.
7. Press "See it as he will". You can walk through it whatever the opening date is.

What he writes back shows up at the bottom of the editor.

## Swapping Cypher for a newer model

1. Put the new files in `public/dankydanky/a/` under new names. Browsers keep the old ones for a long time.
2. Point `lib/danky/scene/cast.js` at them.
3. The model needs the same bone names and the hug pose as the current `cypher.glb`. If the bones differ, `lib/danky/scene/actor.js` is where they are used.

The repository is public, so anything in `public/dankydanky/a/` can be downloaded by anyone.

## Checks

`npm run test:danky`. `/dankydanky?simple` is the version without 3D, which also appears by itself if a browser can't draw the scene.
