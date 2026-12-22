"use client";
// Danky's page. React draws the buttons and panels once; lib/danky/scene/walk.js brings them to life.
import { useEffect, useRef, useState } from "react";
import * as api from "@/lib/danky/client";
import Flat from "./Flat";

export default function Walk() {
  const root = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    if (flat || !root.current) return;
    if (new URLSearchParams(location.search).has("simple")) { setFlat(true); return; }
    const el = root.current;
    let stop: (() => void) | null = null, gone = false;
    (async () => {
      const [{ mount }, who] = await Promise.all([import("@/lib/danky/scene/walk.js"), api.me().catch(() => ({ role: null }))]);
      if (gone) return;
      try {
        stop = mount(el, { inside: !!who.role, unlock: api.unlock, load: api.content, url: api.url, reply: api.reply, save: api.keepsake, debug: process.env.NODE_ENV !== "production" });
      } catch (e) { console.error(e); setFlat(true); }           // no 3D graphics here
    })().catch(() => { if (!gone) setFlat(true); });
    return () => { gone = true; stop?.(); };
  }, [flat]);
  if (flat) return <Flat />;

  return (
    <div className="danky" data-mode="load" ref={root}>
      <a className="skip" href="?simple">Open the simple version: photos and letter, no 3D</a>
      <div id="hud"><div id="km">2,466</div><span>km to go</span></div>

      <form id="gate" className="low" data-in="" autoComplete="off">
        <label htmlFor="pw">Shh, he’s asleep. What’s the word to wake him?</label>
        <div className="row"><input id="pw" type="password" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" maxLength={100} /><button id="go" className="main">Wake him</button></div>
        <p id="msg" role="status" />
      </form>
      <div id="back" className="low" data-in="">
        <p className="big">Shh, he’s asleep.</p>
        <div className="row"><button id="b-wake" type="button" className="main">Wake him</button><button id="b-end" type="button" className="quiet" hidden>Go to the hug</button></div>
      </div>
      <div id="hint" className="low" data-in="" role="status" />

      <div id="wish" className="low" data-in="">
        <p className="big">Make a wish, Danky</p>
        <div className="row"><button id="blow" type="button">Hold to blow</button><button id="mic" type="button" className="quiet">Use my mic</button></div>
        <p id="wmsg" role="status" />
      </div>
      <article id="note" className="panel paper" data-in="" tabIndex={-1} aria-label="Letter"><p id="ltext" className="hand" /><button id="note-next" type="button" className="main">Keep this</button></article>
      <div id="keep" className="low" data-in="">
        <p className="big">This stays here. Come back whenever.</p>
        <div className="row">
          <button id="k-photos" type="button" data-if="photos">Photos</button><button id="k-letter" type="button" data-if="letter">Letter</button><button id="k-write" type="button">Write back</button>
          <button id="k-save" type="button">Save it all</button><button id="k-again" type="button">Walk it again</button>
        </div>
        <p id="kept" role="status" />
      </div>
      <form id="write" className="panel paper" data-in="">
        <label htmlFor="wtext">Write back to Haziq</label>
        <textarea id="wtext" className="hand" maxLength={4000} />
        <div className="row"><button id="w-send" className="main">Send</button><button id="w-back" type="button" className="plain">Back to the hug</button></div>
        <p id="wrote" role="status" />
      </form>

      <div id="viewer" role="group" aria-label="Photo"><p id="vcap" aria-live="polite" /><p id="vsay" className="unseen" aria-live="polite" />
        <button id="vprev" type="button" className="quiet">Previous</button><button id="vflip" type="button">Turn over</button><button id="vnext" type="button" className="quiet">Next</button><button id="vclose" type="button" className="quiet">Put back</button>
      </div>
      <button id="snd" type="button" className="quiet" aria-pressed="true">Sound on</button>
      <div id="boot" role="status"><span id="boot-msg">Getting your walk ready</span><i><b id="bar" /></i></div>
    </div>
  );
}
