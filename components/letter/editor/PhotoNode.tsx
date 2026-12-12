"use client";
import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { photoUrl } from "@/lib/letter/client";

// A photo taped into the letter: an atom block with a handwritten caption. Attrs match lib/letter/doc.ts.
function PhotoView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const { photoId, caption, size, tilt } = node.attrs as { photoId: string; caption: string; size: string; tilt: number };
  const editable = editor.isEditable;
  return (
    <NodeViewWrapper as="figure" className={`lt-print ${size}${selected ? " selected" : ""}`} style={{ ["--r" as string]: `${tilt}deg` }} data-drag-handle>
      <span className={`lt-tape${size === "small" ? " b" : ""}`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl(photoId)} alt={caption || "a photo"} draggable={false} />
      {editable ? (
        <input className="lt-caption" value={caption} maxLength={200} placeholder="write a caption…"
          onChange={(e) => updateAttributes({ caption: e.target.value })} onKeyDown={(e) => e.stopPropagation()} />
      ) : caption ? <figcaption>{caption}</figcaption> : null}
      {editable && (
        <div className="lt-print-tools" contentEditable={false}>
          {(["small", "wide", "full"] as const).map((s) => (
            <button key={s} type="button" className={s === size ? "on" : ""} onClick={() => updateAttributes({ size: s })}>{s}</button>
          ))}
          <button type="button" onClick={() => deleteNode()} aria-label="Remove photo">remove</button>
        </div>
      )}
    </NodeViewWrapper>
  );
}

export const PhotoNode = Node.create({
  name: "photo",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      photoId: { default: null, parseHTML: (el) => el.getAttribute("data-photo-id"), renderHTML: (a) => ({ "data-photo-id": a.photoId }) },
      caption: { default: "", parseHTML: (el) => el.getAttribute("data-caption") || "", renderHTML: (a) => ({ "data-caption": a.caption }) },
      size: { default: "wide", parseHTML: (el) => el.getAttribute("data-size") || "wide", renderHTML: (a) => ({ "data-size": a.size }) },
      tilt: { default: 0, parseHTML: (el) => Number(el.getAttribute("data-tilt")) || 0, renderHTML: (a) => ({ "data-tilt": a.tilt }) },
    };
  },
  parseHTML() { return [{ tag: "figure[data-photo-id]" }]; },
  renderHTML({ HTMLAttributes }) { return ["figure", mergeAttributes(HTMLAttributes)]; },
  addNodeView() { return ReactNodeViewRenderer(PhotoView); },
});
