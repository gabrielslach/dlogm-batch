import { useRef, useState } from "react";
import { LUTS } from "./config";
import { saveVideo } from "./save";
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

function JobRow({
  job,
  onCancel,
  onRemove,
  onRetry,
}: {
  job: Job;
  onCancel(): void;
  onRemove(): void;
  onRetry(): void;
}) {
  return (
    <li className="job">
      <div className="job-head">
        <span className="name">{job.file.name}</span>
        <span className="meta">{mb(job.file.size)}</span>
      </div>
      <div className="bar">
        <i
          style={{ width: `${job.progress * 100}%` }}
          data-status={job.status}
        />
      </div>
      <div className="job-foot">
        <span className={`status ${job.status}`}>
          {job.status === "processing"
            ? `Grading ${Math.round(job.progress * 100)}%`
            : job.status === "error"
              ? job.error
              : job.status}
        </span>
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
  const problem = envProblem();
  const input = useRef<HTMLInputElement>(null);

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
      </section>

      {jobs.length === 0 ? (
        <p className="empty">
          No clips yet. Choose one or more D-Log M videos to start the queue.
        </p>
      ) : (
        <ul className="jobs">
          {jobs.map((j) => (
            <JobRow
              key={j.id}
              job={j}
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
