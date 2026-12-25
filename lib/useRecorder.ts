"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SECONDS = 25; // Sarvam accepts up to 30.
const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export type RecorderState = "idle" | "starting" | "recording";

/** Tap to start, tap to stop. Stops by itself at 25 seconds and always releases the mic. */
export function useRecorder(onClip: (clip: Blob) => void, onProblem: (message: string) => void) {
  const [state, setState] = useState<RecorderState>("idle");
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gone = useRef(false);
  const handlers = useRef({ onClip, onProblem });
  useEffect(() => {
    handlers.current = { onClip, onProblem };
  });

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stop();
    };
  }, [stop]);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      handlers.current.onProblem("This browser can't record. You can type instead.");
      return;
    }
    setState("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      setState("idle");
      const denied = e instanceof DOMException && e.name === "NotAllowedError";
      handlers.current.onProblem(denied ? "The microphone is blocked. Allow it in your browser settings, or type instead." : "No microphone was found. You can type instead.");
      return;
    }
    const release = () => stream.getTracks().forEach((t) => t.stop());
    if (gone.current) return release();
    try {
      const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 64_000 });
      const parts: Blob[] = [];
      const began = Date.now();
      rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
      rec.onstop = () => {
        release();
        recorder.current = null;
        if (gone.current) return;
        setState("idle");
        if (Date.now() - began < 500 || !parts.length) handlers.current.onProblem("That was too short. Tap, speak, then tap again.");
        else handlers.current.onClip(new Blob(parts, { type: rec.mimeType }));
      };
      recorder.current = rec;
      rec.start();
      setState("recording");
      timer.current = setTimeout(stop, MAX_SECONDS * 1000);
    } catch {
      release();
      setState("idle");
      handlers.current.onProblem("Recording could not start. You can type instead.");
    }
  }, [stop]);

  return { state, start, stop };
}
