import { useRef, useState } from "react";
import { LUTS } from "./config";
import { saveVideo, saveVideos } from "./save";
import { useBatch, type Job, type Settings } from "./useBatch";
import { useThumbnail } from "./useThumbnail";

function envProblem(): string | null {
  if (!window.isSecureContext)
    return "This page is not served over HTTPS, so the browser disables video processing. Open the https:// address.";
  if (!("VideoDecoder" in window) || !("VideoEncoder" in window))
    return "This browser has no WebCodecs support. On iPad, update to iPadOS 16.4 or later.";
  return null;
}

const outName = (f: File) => f.name.replace(/\.[^.]+$/, "") + "_rec709.mp4";
const mb = (n: number) => (n / 1048576).toFixed(0) + " MB";

function JobRow({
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
    <li className="card">
      <div
        className="thumb"
        style={thumb ? { backgroundImage: `url(${thumb})` } : undefined}
      >
        {job.status === "done" && (
          <input
            type="checkbox"
            className="check pick"
            checked={selected}
            onChange={onToggle}
            aria-label={`Select ${job.file.name}`}
          />
        )}
        <span className={`badge ${job.status}`}>
          {job.status === "processing"
            ? `${Math.round(job.progress * 100)}%`
            : job.status}
        </span>
      </div>
      <div className="bar">
        <i
          style={{ width: `${job.progress * 100}%` }}
          data-status={job.status}
        />
      </div>
      <div className="card-body">
        <span className="name">
          {job.status === "done" ? outName(job.file) : job.file.name}
        </span>
        <span className="meta">{mb(job.file.size)}</span>
        {job.status === "error" && (
          <span className="status error">{job.error}</span>
        )}
        <span className="actions">
          {job.status === "done" && (
            <button
              className="primary"
              onClick={() => saveVideo(job.result!, outName(job.file))}
            >
              Save
            </button>
          )}
          {job.status === "processing" && (
            <button onClick={onCancel}>Stop</button>
          )}
          {(job.status === "error" || job.status === "cancelled") && (
            <button onClick={onRetry}>Retry</button>
          )}
          {job.status !== "processing" && (
            <button onClick={onRemove}>Remove</button>
          )}
        </span>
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
    <main>
      <header>
        <h1>D-Log M Batch</h1>
        <p>Apply a LUT to Pocket 3 clips. Everything stays on this device.</p>
      </header>

      {problem && <p className="problem">{problem}</p>}
      <button className="drop" onClick={() => input.current?.click()}>
        Choose videos
      </button>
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

      <section className="settings">
        <label>
          LUT
          <select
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

        <details className="advanced">
          <summary>Advanced</summary>
          <div className="advanced-body">
            <label>
              Codec
              <select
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
            <label>
              Bitrate: {settings.bitrateMbps} Mbps
              <input
                type="range"
                min={10}
                max={150}
                step={5}
                value={settings.bitrateMbps}
                onChange={(e) =>
                  setSettings({ ...settings, bitrateMbps: +e.target.value })
                }
              />
            </label>
          </div>
        </details>
      </section>

      {done.length > 0 && (
        <div className="toolbar">
          <label className="selectall">
            <input
              type="checkbox"
              className="check"
              checked={allPicked}
              onChange={toggleAll}
            />
            Select all finished
          </label>
          <button
            className="primary"
            disabled={picked.length === 0}
            onClick={() =>
              saveVideos(
                picked.map((j) => ({ blob: j.result!, name: outName(j.file) })),
              )
            }
          >
            Save {picked.length || ""} selected
          </button>
        </div>
      )}

      {jobs.length === 0 ? (
        <p className="empty">
          No clips yet. Choose one or more D-Log M videos to start the queue.
        </p>
      ) : (
        <ul className="grid">
          {jobs.map((j) => (
            <JobRow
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
