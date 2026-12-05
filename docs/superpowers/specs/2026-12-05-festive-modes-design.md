# Festive modes and the Cypher logo

Mockups: the "Festive modes: Christmas & Hari Raya mockups" design canvas (approved 2026-12-05).

## Intent
The site dresses itself up by the calendar, without decoration ever competing with content.
Every season can be switched off from the bottom of the page.

## When (Singapore time, whole months)
- December: christmas
- February and March: raya (full Hari Raya both months, no separate Ramadan look)
- Preview any season with `?season=christmas`, `?season=raya` or `?season=none`.

## Where
- **Main site, background only.** Snow (christmas) or rising lantern embers plus a crescent moon (raya), inside the
  two sky scenes (hero, sign-off). Layer order: sky shader → festive layer → sparkles, wires, type, fox.
- **/connect, full dress-up.** Weather, fairy lights or a ketupat garland, a Santa hat or songkok on Cypher, a greeting
  banner, season-coloured tape and snow caps, a one-time present / duit raya tile, a snowbank or pelita row at the foot.
  All of it sits behind the content.
- **/eae, never.**

## The switch
In the footer of the main site and /connect, only during a season. Off turns every season off and is remembered
in `localStorage` (`cypher:festive = off`). Cypher reacts when it's flipped.

## Rules
- Nothing festive covers a link, a name or a button.
- Reduced motion: still flakes/embers, no falling, no swaying.
- No new images for decorations: CSS, inline SVG and one canvas per scene. Season is resolved on the client
  (pages are cached for a day), so nothing festive is server-rendered.

## The Cypher logo
`components/CypherMark.tsx` (inline SVG, takes the text colour) replaces "Cypher" wherever it is a title:
/connect header, "Meet Cypher" tile, "MEET CYPHER", "CYPHER GOT a body", the footer name plate and the giant
footer word (was "CYPHERR"). Sentences keep the word. The version with Cypher's head (`public/brand/cypher-lockup.*`)
is on the boot screen. The nav's "HAZIQ·CYPHERR" stays as text.
