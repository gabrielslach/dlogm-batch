/** Prefer the share sheet on mobile (lets iOS/Android save to Photos); fall back to a download. */
export async function saveVideo(blob: Blob, name: string) {
  const file = new File([blob], name, { type: "video/mp4" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), {
    href: url,
    download: name,
  }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
