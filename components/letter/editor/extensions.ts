import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { PhotoNode } from "./PhotoNode";

// Exactly the node and mark set lib/letter/doc.ts allows; everything else in StarterKit is off.
export function letterExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [2] },
      bulletList: false, orderedList: false, listItem: false, listKeymap: false,
      code: false, codeBlock: false, strike: false, link: false,
      dropcursor: { color: "#3fcf86", width: 2 },
    }),
    Placeholder.configure({ placeholder: "Dear future me…" }),
    PhotoNode,
  ];
}
