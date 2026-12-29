"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SECONDS = 25; // Sarvam accepts up to 30.
const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

const ANSWER_SECONDS = 15; // Some phones never answer the permission question.

/** Where to switch the mic back on, in words that match the phone in hand. */
export function micHelp(error: string, agent: string) {
  const iphone = /iPhone|iPad/.test(agent);
  const chrome = /CriOS/.test(agent);
  if (error === "NotAllowedError" || error === "NoAnswer") {
    const lead = error === "NoAnswer" ? "The phone did not answer. Tap the mic to try again. If that does not help, check this." : "The microphone is blocked.";
    if (iphone && chrome) return `${lead} Open iPhone Settings, then Apps, then Chrome, and turn on Microphone. Then come back and reload this page.`;
    // Safari asks afresh on the next tap, so Settings is only the second step.
    if (iphone && error === "NotAllowedError") return "The microphone was not allowed. Tap the mic again and choose Allow. If your phone doesn't ask, open iPhone Settings, then Apps, then Safari, then Microphone, choose Ask or Allow, and reload this page.";
    if (iphone) return `${lead} Open iPhone Settings, then Apps, then Safari, then Microphone, and choose Ask or Allow. Then reload this page.`;
    return `${lead} Allow the microphone for this site in your browser, then reload this page.`;
  }
  if (error === "NotFoundError") return "No microphone was found.";
  if (error === "NotReadableError" || error === "AbortError") return "Another app is using the microphone, such as a call. Close it and try again.";
  return `The microphone could not start (${error}).`;
}

export type RecorderState = "idle" | "starting" | "recording";

/** Tap to start, tap to stop. Stops by itself at 25 seconds and always releases the mic. */
export function useRecorder(onClip: (clip: Blob) => void, onProblem: (message: string) => void) {
  const [state, setState] = useState<RecorderState>("idle");
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gone = useRef(false);
  const dropped = useRef(false);
  const attempt = useRef(0);
  const handlers = useRef({ onClip, onProblem });
  useEffect(() => {
    handlers.current = { onClip, onProblem };
  });

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  /** They chose another way, so what was heard is thrown away and nothing is said about it. */
  const cancel = useCallback(() => {
    attempt.current++;
    clearTimeout(timer.current);
    if (recorder.current?.state === "recording") { dropped.current = true; recorder.current.stop(); }
    setState("idle");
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
    const mine = ++attempt.current;
    const patience = setTimeout(() => {
      if (mine !== attempt.current) return;
      attempt.current++;
      setState("idle");
      handlers.current.onProblem(micHelp("NoAnswer", navigator.userAgent));
    }, ANSWER_SECONDS * 1000);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      if (mine !== attempt.current) return;
      setState("idle");
      handlers.current.onProblem(micHelp(e instanceof Error ? e.name : "unknown", navigator.userAgent));
      return;
    } finally {
      clearTimeout(patience);
    }
    const release = () => stream.getTracks().forEach((t) => t.stop());
    if (gone.current || mine !== attempt.current) return release(); // The answer came too late.
    try {
      const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 64_000 });
      const parts: Blob[] = [];
      const began = Date.now();
      rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
      rec.onstop = () => {
        release();
        recorder.current = null;
        if (dropped.current) { dropped.current = false; return; }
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

  return { state, start, stop, cancel };
}
