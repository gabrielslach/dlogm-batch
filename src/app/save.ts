export interface SaveItem {
  blob: Blob;
  name: string;
}

/** One share sheet for all files on mobile; sequential downloads as a fallback. */
export async function saveVideos(items: SaveItem[]) {
  const files = items.map(
    (i) => new File([i.blob], i.name, { type: "video/mp4" }),
  );
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  for (const f of files) {
    const url = URL.createObjectURL(f);
    Object.assign(document.createElement("a"), {
      href: url,
      download: f.name,
    }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    await new Promise((r) => setTimeout(r, 400));
  }
}

export const saveVideo = (blob: Blob, name: string) =>
  saveVideos([{ blob, name }]);
