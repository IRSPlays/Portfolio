"use client";
import { useEffect } from "react";

export default function ImageViewer({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="ch-viewer" role="dialog" aria-label="Photo" onClick={onClose}>
      <img src={src} alt="" onClick={(e) => e.stopPropagation()} />
      <div className="ch-viewer-bar">
        <a className="ch-btn ghost" href={src} download onClick={(e) => e.stopPropagation()}>save</a>
        <button className="ch-btn ghost" onClick={onClose}>close</button>
      </div>
    </div>
  );
}
