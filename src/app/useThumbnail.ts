import { useEffect, useState } from "react";
import { ALL_FORMATS, BlobSource, CanvasSink, Input } from "mediabunny";

// Decode one thumbnail at a time so a big batch doesn't exhaust memory on mobile.
let chain: Promise<unknown> = Promise.resolve();
const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
  const run = chain.then(task, task);
  chain = run.catch(() => {});
  return run;
};

async function grabFrame(blob: Blob, width: number): Promise<Blob | null> {
  const input = new Input({
    source: new BlobSource(blob),
    formats: ALL_FORMATS,
  });
  const track = await input.getPrimaryVideoTrack();
  if (!track) return null;

  const start = await track.getFirstTimestamp();
  const duration = await track.computeDuration();
  const sink = new CanvasSink(track, { width });
  const frame = await sink.getCanvas(
    Math.min(start + 0.5, start + duration / 2),
  );
  if (!frame) return null;

  const c = frame.canvas as HTMLCanvasElement | OffscreenCanvas;
  if ("convertToBlob" in c)
    return c.convertToBlob({ type: "image/jpeg", quality: 0.8 });
  return new Promise((res) =>
    (c as HTMLCanvasElement).toBlob(res, "image/jpeg", 0.8),
  );
}

/** One decoded frame (~0.5s in) from a video blob, as an object URL. */
export function useThumbnail(
  blob: Blob | undefined,
  width = 360,
): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) return;
    let dead = false;
    let made: string | null = null;

    enqueue(() => grabFrame(blob, width))
      .then((img) => {
        if (dead || !img) return;
        made = URL.createObjectURL(img);
        setUrl(made);
      })
      .catch(() => {}); // no thumbnail: the card keeps its grey placeholder

    return () => {
      dead = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [blob, width]);

  return url;
}
