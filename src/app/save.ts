export interface SaveItem {
  blob: Blob;
  name: string;
}
export type SaveResult = "shared" | "downloaded" | "cancelled";
export interface SaveOutcome {
  result: SaveResult;
  saved: number;
}

// Keep each share sheet small enough that iPadOS doesn't run out of memory.
const MAX_BYTES = 400 * 1024 * 1024;
const MAX_FILES = 8;

/** Shares the first batch that fits the budget (always at least one clip). `saved` says how many went. */
export async function saveVideos(items: SaveItem[]): Promise<SaveOutcome> {
  const batch: SaveItem[] = [];
  let bytes = 0;
  for (const i of items) {
    if (
      batch.length &&
      (batch.length >= MAX_FILES || bytes + i.blob.size > MAX_BYTES)
    )
      break;
    batch.push(i);
    bytes += i.blob.size;
  }

  const files = batch.map(
    (i) => new File([i.blob], i.name, { type: "video/mp4" }),
  );
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return { result: "shared", saved: batch.length };
    } catch (e) {
      if ((e as Error).name === "AbortError")
        return { result: "cancelled", saved: 0 };
    }
  }

  // Fallback: plain downloads for everything.
  for (const i of items) {
    const url = URL.createObjectURL(i.blob);
    Object.assign(document.createElement("a"), {
      href: url,
      download: i.name,
    }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    await new Promise((r) => setTimeout(r, 400));
  }
  return { result: "downloaded", saved: items.length };
}
