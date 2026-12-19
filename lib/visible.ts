// Calls onChange(true/false) as the element enters or leaves the viewport (with a small margin),
// so animation loops can sleep while nobody can see them. Returns a cleanup function.
export function watchVisible(el: Element, onChange: (visible: boolean) => void, margin = "100px"): () => void {
  if (typeof IntersectionObserver === "undefined") { onChange(true); return () => {}; }
  const io = new IntersectionObserver(([e]) => onChange(e.isIntersecting), { rootMargin: margin });
  io.observe(el);
  return () => io.disconnect();
}
