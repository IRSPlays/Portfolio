"use client";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import type { Doc, DocNode } from "@/lib/letter/doc";
import { photoUrl } from "@/lib/letter/client";

// Renders a sanitised letter doc as React elements (never raw HTML). Every top-level block is a "line" (.ln)
// so the first reading can fade the letter in, top to bottom.
function inline(n: DocNode, i: number): ReactNode {
  if (n.type === "hardBreak") return <br key={i} />;
  let out: ReactNode = n.text ?? "";
  for (const m of n.marks ?? []) out = m.type === "bold" ? <strong>{out}</strong> : m.type === "italic" ? <em>{out}</em> : <u>{out}</u>;
  return <Fragment key={i}>{out}</Fragment>;
}
const inlines = (c?: DocNode[]) => c?.map(inline);

function blockEl(n: DocNode, cls: string, style?: React.CSSProperties): ReactNode {
  switch (n.type) {
    case "paragraph": return <p className={cls} style={style}>{inlines(n.content)}</p>;
    case "heading": return <h2 className={cls} style={style}>{inlines(n.content)}</h2>;
    case "horizontalRule": return <hr className={cls} style={style} />;
    case "blockquote": return <blockquote className={cls} style={style}>{n.content?.map((p, i) => <p key={i}>{inlines(p.content)}</p>)}</blockquote>;
    case "photo": {
      const a = n.attrs as { photoId: string; caption: string; size: string; tilt: number };
      return (
        <figure className={`lt-print ${a.size} ${cls}`} style={{ ...style, ["--r" as string]: `${a.tilt}deg` }}>
          <span className={`lt-tape${a.size === "small" ? " b" : ""}`} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photoUrl(a.photoId)} alt={a.caption || "a photo"} loading="lazy" />
          {a.caption && <figcaption>{a.caption}</figcaption>}
        </figure>
      );
    }
  }
  return null;
}

export default function DocView({ doc, reveal, start = 300, step = 420, onLines }: { doc: Doc; reveal: boolean; start?: number; step?: number; onLines?: (n: number) => void }) {
  let end = doc.content.length; // the editor keeps an empty line at the end; don't render it as a gap
  while (end > 0 && doc.content[end - 1].type === "paragraph" && !doc.content[end - 1].content?.length) end--;
  const blocks = doc.content.slice(0, end);
  const [shown, setShown] = useState(reveal ? 0 : blocks.length);
  useEffect(() => {
    onLines?.(blocks.length);
    if (!reveal) return;
    const ts = blocks.map((_, i) => setTimeout(() => setShown((s) => Math.max(s, i + 1)), start + i * step));
    return () => ts.forEach(clearTimeout);
  }, [reveal, blocks.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`lt-doc${reveal ? " lt-reveal" : ""}`}>
      {blocks.map((b, i) => <Fragment key={i}>{blockEl(b, `ln${i < shown ? " in" : ""}`)}</Fragment>)}
      <div className="lt-clear" />
    </div>
  );
}
