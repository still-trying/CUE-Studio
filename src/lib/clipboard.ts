/** Copies text. Falls back to a hidden textarea where the Clipboard API is blocked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    let el: HTMLTextAreaElement | undefined;
    try {
      el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      el?.remove();
    }
  }
}
