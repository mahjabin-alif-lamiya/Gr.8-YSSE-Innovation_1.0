import type { Label } from "@/constants/labels";

const LOOKALIKE: Record<string, string> = { a: "а", c: "с", e: "е", o: "о", p: "р", x: "х", y: "у" };
// Vowel signs and letters that people really mix up when typing Bangla.
const BANGLA_TYPO: Record<string, string> = { "ি": "ী", "ু": "ূ", "ণ": "ন", "শ": "স", "ষ": "শ" };
const LINK = /(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?/gi;

/** Small edits that scammers use to slip past a filter. */
export const ATTACKS: { id: string; name: Label; apply: (text: string) => string }[] = [
  {
    id: "typo",
    name: ["বানান ভুল", "Typos"],
    apply: (t) =>
      t.replace(/[a-z]{5,}/gi, (w, at: number) => (/[.\-/]/.test((t[at - 1] ?? "") + (t[at + w.length] ?? "")) ? w : w[0] + w[2] + w[1] + w.slice(3)))
        .replace(/[িুণশষ]/g, (c) => BANGLA_TYPO[c]),
  },
  { id: "lookalike", name: ["দেখতে এক রকম অক্ষর", "Lookalike letters"], apply: (t) => t.replace(/[aceopxy]/g, (c) => LOOKALIKE[c]) },
  { id: "invisible", name: ["অদৃশ্য অক্ষর", "Invisible characters"], apply: (t) => t.replace(/([a-z]{2})(?=[a-z])/gi, "$1\u200b") },
  { id: "spaces", name: ["শব্দ ভাঙা", "Broken words"], apply: (t) => t.replace(/\b([a-z]{2})([a-z]{3,})\b(?![.-])/gi, "$1 $2") },
  { id: "short", name: ["ছোট লিংক", "Short link"], apply: (t) => t.replace(LINK, "bit.ly/3xAmPle") },
];
