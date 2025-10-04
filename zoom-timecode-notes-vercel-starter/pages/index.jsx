import { useEffect, useRef, useState } from "react";

const getZoomSdk = () => {
  if (typeof window !== "undefined" && window.zoomSdk) return window.zoomSdk;
  try { return require("@zoom/appssdk"); } catch { return null; }
};

function smpte30FromSeconds(sec) {
  const fps = 30;
  const totalFrames = Math.max(0, Math.round(sec * fps));
  const ff = totalFrames % fps;
  const totalSeconds = Math.floor(totalFrames / fps);
  const ss = totalSeconds % 60;
  const mm = Math.floor(totalSeconds / 60) % 60;
  const hh = Math.floor(totalSeconds / 3600);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}:${pad(ff)}`;
}

export default function Home() {
  const [ready, setReady] = useState(false);
  const [meetingId, setMeetingId] = useState("");
  const [role, setRole] = useState("");
  const [recordingState, setRecordingState] = useState("idle");
  const [tc, setTc] = useState("00:00:00:00");
  const [note, setNote] = useState("");
  const [project, setProject] = useState(null);

  const baselineRef = useRef(null);
  const rafRef = useRef(0);

  useEffect(() => {
    let mounted = true;
    const zoomSdk = getZoomSdk();
    (async () => {
      try {
        if (!zoomSdk?.config) {
          console.warn("Zoom SDK not available (normal in a regular browser).");
          setReady(true);
          return;
        }
        await zoomSdk.config({
          capabilities: [
            "getRunningContext",
            "getMeetingContext",
            "onCloudRecording",
            "openUrl",
          ],
        });
        await zoomSdk.getRunningContext();
        const ctx = await zoomSdk.getMeetingContext();
        if (!mounted) return;
        setMeetingId(ctx.meetingUUID || ctx.meetingNumber || "");
        setRole(ctx.role || "");

        await zoomSdk.addEventListener("onCloudRecording", (event) => {
          const a = (event?.action || "").toLowerCase();
          const state = /started|recording|resumed/.test(a)
            ? "recording"
            : a === "paused"
            ? "paused"
            : a === "stopped"
            ? "stopped"
            : a === "connecting"
            ? "connecting"
            : "idle";

          setRecordingState(state);

          if (state === "recording") {
            if (!baselineRef.current) baselineRef.current = Date.now();
            startTicker();
            if (!project) createProject();
          } else if (state === "paused" || state === "stopped") {
            cancelAnimationFrame(rafRef.current);
          }
        });

        setReady(true);
      } catch (e) {
        console.error("Zoom SDK init failed:", e);
        setReady(true);
      }
    })();
    return () => { mounted = false; cancelAnimationFrame(rafRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startTicker() {
    function tick() {
      if (!baselineRef.current) return;
      const elapsedSec = (Date.now() - baselineRef.current) / 1000;
      setTc(smpte30FromSeconds(elapsedSec));
      rafRef.current = requestAnimationFrame(tick);
    }
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
  }

  async function createProject() {
    try {
      const res = await fetch("/api/create-project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `Zoom Notes — ${meetingId || "Session"}`, framerate: 30, meetingId }),
      });
      if (!res.ok) throw new Error("Create project failed");
      const data = await res.json();
      setProject({ projectId: data.projectId, projectKey: data.projectKey });
      await postNote("00:00:00:00", "Recording started");
    } catch (e) {
      console.error(e);
      alert("Failed to create EditingTools project. Check env var on server.");
    }
  }

  async function postNote(timecode, comment) {
    if (!project) return;
    const res = await fetch("/api/post-note", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: project.projectId, projectKey: project.projectKey, timecode, comment }),
    });
    if (!res.ok) { console.error("post-note failed"); alert("Posting note failed."); }
  }

  async function handleAddNote() {
    if (!baselineRef.current || !project) return;
    const elapsedSec = (Date.now() - baselineRef.current) / 1000;
    const timecode = smpte30FromSeconds(elapsedSec);
    await postNote(timecode, note || "Marker");
    setNote("");
  }

  async function openEditingTools() {
    if (!project) return;
    const url = `https://app.editingtools.io/livenotes/${project.projectId}/${project.projectKey}`;
    const zoomSdk = getZoomSdk();
    try { if (zoomSdk?.openUrl) await zoomSdk.openUrl({ url }); else window.open(url, "_blank"); }
    catch { window.open(url, "_blank"); }
  }

  const wrap = { maxWidth: 720, margin: "0 auto", padding: 24, color: "white" };
  const card = { background: "#0f172a", borderRadius: 16, padding: 20, boxShadow: "0 8px 20px rgba(0,0,0,.25)" };
  const label = { fontSize: 12, letterSpacing: 1, textTransform: "uppercase", opacity: .7 };

  return (
    <div style={{ minHeight: "100vh", background: "#0b1220" }}>
      <div style={wrap}>
        <h1 style={{ fontSize: 24, fontWeight: 600 }}>Timecode Notes — Zoom App (30 fps)</h1>
        <p style={{ opacity: .8, fontSize: 13, marginTop: 6 }}>
          Meeting: {meetingId || "—"} • Role: {role || "—"}
        </p>

        <div style={{ display: "grid", gap: 16, marginTop: 24 }}>
          <div style={card}>
            <div style={label}>Recording status</div>
            <div style={{ marginTop: 4, fontSize: 18 }}>{recordingState}</div>
            <div style={{ ...label, marginTop: 16 }}>Timecode (SMPTE 30 fps)</div>
            <div style={{ marginTop: 6, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 40 }}>
              {tc}
            </div>
            <div style={{ marginTop: 8, opacity: .6, fontSize: 12 }}>Timer zeros when cloud recording starts/resumes.</div>
          </div>

          <div style={card}>
            <div style={label}>Quick note</div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Type a note…"
                style={{ flex: 1, background: "#0b1220", border: "1px solid #1f2a44", borderRadius: 12, color: "white", padding: "10px 12px" }}
              />
              <button
                onClick={handleAddNote}
                disabled={!baselineRef.current || !project}
                style={{ padding: "10px 14px", borderRadius: 12, background: "#0ea5e9", border: 0, color: "white", opacity: (!baselineRef.current || !project) ? .6 : 1 }}
              >
                Add
              </button>
            </div>
            <div style={{ marginTop: 8, opacity: .6, fontSize: 12 }}>Notes are pushed to your EditingTools project.</div>
          </div>

          <div style={{ ...card, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={label}>EditingTools Project</div>
              <div style={{ marginTop: 6, fontSize: 14 }}>{project ? project.projectId : "Will be created on first recording start"}</div>
            </div>
            <button
              onClick={openEditingTools}
              disabled={!project}
              style={{ padding: "10px 14px", borderRadius: 12, background: "#22c55e", border: 0, color: "white", opacity: (!project) ? .6 : 1 }}
            >
              Open Notes
            </button>
          </div>
        </div>

        {!ready && <p style={{ marginTop: 24, opacity: .7 }}>Loading Zoom SDK…</p>}

        <footer style={{ marginTop: 24, opacity: .5, fontSize: 12 }}>
          Built for in‑meeting use. Requires Zoom App permissions & allow‑listed domains.
        </footer>
      </div>
    </div>
  );
}
