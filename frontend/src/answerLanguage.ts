export type Language = "en" | "hi";
export function savedLanguage(): Language | undefined {
  try {
    const l = localStorage.getItem("bb.answerLanguage");
    if (l === "hi" || l === "en") return l;
  } catch {
    /* Use automatic detection when storage is unavailable. */
  }
}
export function saveLanguage(l: Language) {
  try {
    localStorage.setItem("bb.answerLanguage", l);
  } catch {
    /* Session only. */
  }
}
