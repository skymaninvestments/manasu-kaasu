import type { RecorderState } from "@/lib/useRecorder";

type Props = { state: RecorderState; busy: boolean; /** What it is busy with. */ doing?: string; hint?: string; onStart: () => void; onStop: () => void };

export function MicButton({ state, busy, doing = "Understanding…", hint = "Tap and speak", onStart, onStop }: Props) {
  const recording = state === "recording";
  const label = busy ? doing : state === "starting" ? "Allow the microphone if your phone asks" : recording ? "Tap when you're done" : hint;
  return (
    <div className="mic-wrap">
      <button
        type="button"
        className={`mic${recording ? " mic-on" : ""}`}
        disabled={busy || state === "starting"}
        onClick={recording ? onStop : onStart}
        aria-label={recording ? "Stop recording" : "Start recording"}
      >
        <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true">
          {recording ? (
            <rect x="6" y="6" width="12" height="12" rx="3.5" fill="currentColor" />
          ) : (
            <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
              <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
            </g>
          )}
        </svg>
      </button>
      <p role="status">{label}</p>
    </div>
  );
}
