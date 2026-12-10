import { useRef, useState } from "react";
import { Button, buttonStyles } from "./Button";
import { LUTS } from "./config";
import { saveVideo, saveVideos } from "./save";
import { useThumbnail } from "./useThumbnail";
import { useBatch, type Job, type Settings } from "./useBatch";

function envProblem(): string | null {
  if (!window.isSecureContext)
    return "This page is not served over HTTPS, so the browser disables video processing. Open the https:// address.";
  if (!("VideoDecoder" in window) || !("VideoEncoder" in window))
    return "This browser has no WebCodecs support. On iPad, update to iPadOS 16.4 or later.";
  return null;
}

const outName = (f: File) => f.name.replace(/\.[^.]+$/, "") + "_rec709.mp4";
const mb = (n: number) => (n / 1048576).toFixed(0) + " MB";

const field = "grid gap-1 text-sm text-mute";
const control =
  "min-h-11 rounded-xl border border-line bg-white px-3 text-base text-ink focus-visible:outline-3 focus-visible:outline-accent";

const badgeColor: Record<Job["status"], string> = {
  queued: "bg-ink/75",
  processing: "bg-ink/75",
  cancelled: "bg-ink/75",
  done: "bg-accent",
  error: "bg-danger",
};

const iconProps = {
  className: "size-5",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const DownloadIcon = () => (
  <svg {...iconProps}>
    <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14" />
  </svg>
);
const TrashIcon = () => (
  <svg {...iconProps}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
);

function JobCard({
  job,
  selected,
  onToggle,
  onCancel,
  onRemove,
  onRetry,
}: {
  job: Job;
  selected: boolean;
  onToggle(): void;
  onCancel(): void;
  onRemove(): void;
  onRetry(): void;
}) {
  const thumb = useThumbnail(job.result ?? job.file);
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl bg-panel shadow-sm">
      <div
        className="relative aspect-video bg-line bg-cover bg-center"
        style={thumb ? { backgroundImage: `url(${thumb})` } : undefined}
      >
        {job.status === "done" && (
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            aria-label={`Select ${job.file.name}`}
            className="absolute left-2 top-2 size-6 accent-accent"
          />
        )}
        <span
          className={`absolute bottom-2 right-2 rounded-full px-2 py-0.5 text-xs text-white ${badgeColor[job.status]}`}
        >
          {job.status === "processing"
            ? `${Math.round(job.progress * 100)}%`
            : job.status}
        </span>
      </div>

      <div className="h-1 bg-line">
        <div
          className={`h-full transition-[width] motion-reduce:transition-none ${job.status === "error" ? "bg-danger" : "bg-accent"}`}
          style={{ width: `${job.progress * 100}%` }}
        />
      </div>

      <div className="grid gap-1 p-3">
        <span className="truncate font-semibold">
          {job.status === "done" ? outName(job.file) : job.file.name}
        </span>
        <span className="text-sm text-mute">{mb(job.file.size)}</span>
        {job.status === "error" && (
          <span className="text-sm text-danger">{job.error}</span>
        )}
        <div className="mt-2 flex items-center gap-2">
          {job.status === "done" && (
            <Button
              variant="primary"
              size="icon"
              aria-label="Save video"
              title="Save"
              onClick={() => saveVideo(job.result!, outName(job.file))}
            >
              <DownloadIcon />
            </Button>
          )}
          {job.status === "processing" && (
            <Button onClick={onCancel}>Stop</Button>
          )}
          {(job.status === "error" || job.status === "cancelled") && (
            <Button variant="primary" onClick={onRetry}>
              Retry
            </Button>
          )}
          {job.status !== "processing" && (
            <Button
              variant="danger"
              size="icon"
              aria-label="Remove video"
              title="Remove"
              onClick={onRemove}
            >
              <TrashIcon />
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

export default function App() {
  const [settings, setSettings] = useState<Settings>({
    lutUrl: LUTS[0].url,
    codec: "avc",
    bitrateMbps: 50,
  });
  const { jobs, codecs, add, remove, cancel, retry } = useBatch(settings);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const problem = envProblem();
  const input = useRef<HTMLInputElement>(null);

  const done = jobs.filter((j) => j.status === "done");
  const picked = done.filter((j) => selected.has(j.id));
  const allPicked = done.length > 0 && picked.length === done.length;

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const toggleAll = () =>
    setSelected(allPicked ? new Set() : new Set(done.map((j) => j.id)));

  return (
    <main className="mx-auto max-w-xl px-4 pb-[max(28px,env(safe-area-inset-bottom))] pt-[max(20px,env(safe-area-inset-top))]">
      <header className="mb-5">
        <h1 className="text-3xl font-bold tracking-tight">D-Log M Batch</h1>
        <p className="mt-1 text-mute">
          Apply a LUT to Pocket 3 clips. Everything stays on this device.
        </p>
      </header>

      {problem && (
        <p className="mb-3 rounded-xl bg-danger px-3 py-2.5 text-white">
          {problem}
        </p>
      )}

      <Button
        variant="primary"
        size="lg"
        onClick={() => input.current?.click()}
      >
        Choose videos
      </Button>
      <input
        ref={input}
        type="file"
        accept="video/*"
        multiple
        hidden
        onChange={(e) => {
          add([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />

      <section className="my-4 grid gap-3">
        <label className={field}>
          LUT
          <select
            className={control}
            value={settings.lutUrl}
            onChange={(e) =>
              setSettings({ ...settings, lutUrl: e.target.value })
            }
          >
            {LUTS.map((l) => (
              <option key={l.id} value={l.url}>
                {l.label}
              </option>
            ))}
          </select>
        </label>

        <details className="group">
          <summary className="inline-flex min-h-11 w-fit cursor-pointer list-none items-center justify-start gap-1.5 text-sm font-semibold text-accent select-none active:opacity-60 [&::-webkit-details-marker]:hidden">
            Advanced
            <svg
              className="size-4 transition-transform group-open:rotate-180"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 8l5 5 5-5" />
            </svg>
          </summary>
          <div className="grid gap-3 pb-1 pt-3">
            <label className={field}>
              Codec
              <select
                className={control}
                value={settings.codec}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    codec: e.target.value as Settings["codec"],
                  })
                }
              >
                {codecs.map((c) => (
                  <option key={c} value={c}>
                    {c === "avc" ? "H.264" : "H.265"}
                  </option>
                ))}
              </select>
            </label>
            <label className={field}>
              Bitrate: {settings.bitrateMbps} Mbps
              <input
                type="range"
                min={10}
                max={150}
                step={5}
                value={settings.bitrateMbps}
                className="accent-accent"
                onChange={(e) =>
                  setSettings({ ...settings, bitrateMbps: +e.target.value })
                }
              />
            </label>
          </div>
        </details>
      </section>

      {done.length > 0 && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={allPicked}
              onChange={toggleAll}
              className="size-6 accent-accent"
            />
            Select all finished
          </label>
          <Button
            variant="primary"
            disabled={picked.length === 0}
            onClick={() =>
              saveVideos(
                picked.map((j) => ({ blob: j.result!, name: outName(j.file) })),
              )
            }
          >
            Save {picked.length || ""} selected
          </Button>
        </div>
      )}

      {jobs.length === 0 ? (
        <p className="text-mute">
          No clips yet. Choose one or more D-Log M videos to start the queue.
        </p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(155px,1fr))] gap-3">
          {jobs.map((j) => (
            <JobCard
              key={j.id}
              job={j}
              selected={selected.has(j.id)}
              onToggle={() => toggle(j.id)}
              onCancel={() => cancel(j.id)}
              onRemove={() => remove(j.id)}
              onRetry={() => retry(j.id)}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
