/** Web: hand a PNG (base64) to the browser's share sheet, or download it where sharing files is not supported. */
export async function sharePng(base64: string, name: string): Promise<boolean> {
  try {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const file = new File([bytes], name, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return true; }
    const url = URL.createObjectURL(file); const a = document.createElement("a"); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch (e) { return (e as Error)?.name === "AbortError"; } // closing the share sheet is not an error
}
