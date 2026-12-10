import { useCallback, useEffect, useReducer, useRef } from "react";
import { VideoEngine, type Codec } from "../engine";

export type Status = "queued" | "processing" | "done" | "error" | "cancelled";
export interface Job {
  id: string;
  file: File;
  status: Status;
  progress: number;
  result?: Blob;
  error?: string;
}
export interface Settings {
  lutUrl: string;
  codec: Codec;
  bitrateMbps: number;
}

type Action =
  | { t: "add"; files: File[] }
  | { t: "patch"; id: string; p: Partial<Job> }
  | { t: "remove"; id: string }
  | { t: "reset"; id: string };

const reducer = (s: Job[], a: Action): Job[] => {
  switch (a.t) {
    case "add":
      return [
        ...s,
        ...a.files.map((file) => ({
          id: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2),
          file,
          status: "queued" as const,
          progress: 0,
        })),
      ];
    case "patch":
      return s.map((j) => (j.id === a.id ? { ...j, ...a.p } : j));
    case "remove":
      return s.filter((j) => j.id !== a.id);
    case "reset":
      return s.map((j) =>
        j.id === a.id
          ? { ...j, status: "queued", progress: 0, error: undefined }
          : j,
      );
  }
};

export function useBatch(settings: Settings) {
  const [jobs, dispatch] = useReducer(reducer, []);
  const engine = useRef<VideoEngine>();
  const active = useRef<{ id: string; cancel: () => void } | null>(null);
  const [codecs, setCodecs] = useReducer(
    (_: Codec[], c: Codec[]) => c,
    ["avc"],
  );

  useEffect(() => {
    engine.current = new VideoEngine();
    engine.current.supportedCodecs().then(setCodecs);
    return () => engine.current?.terminate();
  }, []);

  // Sequential queue: run the next queued job whenever nothing is active.
  useEffect(() => {
    if (active.current) return;
    const next = jobs.find((j) => j.status === "queued");
    if (!next) return;
    active.current = { id: next.id, cancel: () => {} };
    dispatch({ t: "patch", id: next.id, p: { status: "processing" } });

    (async () => {
      const wake = await (navigator as any).wakeLock
        ?.request("screen")
        .catch(() => null);
      try {
        const lutText = await (await fetch(settings.lutUrl)).text();
        const h = engine.current!.process(
          next.file,
          {
            lutText,
            codec: settings.codec,
            bitrate: settings.bitrateMbps * 1e6,
          },
          (progress) => dispatch({ t: "patch", id: next.id, p: { progress } }),
        );
        active.current = { id: next.id, cancel: h.cancel };
        const result = await h.result;
        dispatch({
          t: "patch",
          id: next.id,
          p: { status: "done", progress: 1, result },
        });
      } catch (e: any) {
        dispatch({
          t: "patch",
          id: next.id,
          p: e.cancelled
            ? { status: "cancelled" }
            : { status: "error", error: e.message },
        });
      } finally {
        wake?.release();
        active.current = null;
        dispatch({ t: "patch", id: "", p: {} }); // re-trigger the queue effect
      }
    })();
  }, [jobs, settings]);

  return {
    jobs,
    codecs,
    add: useCallback((files: File[]) => dispatch({ t: "add", files }), []),
    remove: useCallback((id: string) => {
      if (active.current?.id === id) active.current.cancel();
      dispatch({ t: "remove", id });
    }, []),
    cancel: useCallback((id: string) => {
      if (active.current?.id === id) active.current.cancel();
    }, []),
    retry: useCallback((id: string) => dispatch({ t: "reset", id }), []),
  };
}
