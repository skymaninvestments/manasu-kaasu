import { IconArrowLeft } from "@tabler/icons-react";
import { type FormEvent, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Logo } from "./Logo";

function explain(code: string | undefined) {
  if (code === "invalid_credentials") return "That email and password don't match.";
  if (code === "email_not_confirmed") return "Open the link in the email we sent you, then sign in.";
  if (code === "user_already_exists") return "That email already has an account. Sign in instead.";
  if (code === "weak_password") return "Choose a longer password that is hard to guess.";
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit") return "Too many tries. Wait a few minutes and try again.";
  if (code === "email_address_invalid" || code === "validation_failed") return "Check the email address.";
  return "That did not work. Check your connection and try again.";
}

export function Login({ invited, fresh, onSample }: { invited: boolean; /** They chose to start, not to sign in. */ fresh: boolean; onSample: () => void }) {
  const [joining, setJoining] = useState(invited || fresh);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const login = { email: String(form.get("email")).trim(), password: String(form.get("password")) };
    setBusy(true);
    setNote("");
    const auth = supabase().auth;
    try {
      const { data, error } = joining
        ? await auth.signUp({ ...login, options: { emailRedirectTo: location.origin } })
        : await auth.signInWithPassword(login);
      if (error) setNote(explain(error.code));
      else if (!data.session) {
        setJoining(false);
        setNote("Almost done. Open the link in the email we sent you, then sign in.");
      }
    } catch {
      setNote(explain(undefined));
    }
    setBusy(false);
  }

  return (
    <>
      <header className={invited ? undefined : "bar"}>
        {!invited && <a className="round" href="#" aria-label="Back to the first page"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>}
        <h1><Logo /></h1>
        {invited && <p className="tagline">The family budget you can talk to.</p>}
      </header>
      {invited && <p className="welcome">You have been invited to a family. Create your account or sign in, and your code will be filled in.</p>}
      <form className="card stack" onSubmit={submit}>
        <h2>{joining ? "Create your account" : "Sign in"}</h2>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>
          Password{joining && " (8 characters or more)"}
          <input name="password" type="password" autoComplete={joining ? "new-password" : "current-password"} minLength={joining ? 8 : undefined} required />
        </label>
        {note && <p className="problem" role="alert">{note}</p>}
        <button type="submit" disabled={busy}>{busy ? "One moment…" : joining ? "Create account" : "Sign in"}</button>
        <button type="button" className="quiet" onClick={() => { setJoining(!joining); setNote(""); }}>
          {joining ? "I already have an account" : "I'm new here"}
        </button>
      </form>
      <button type="button" className="soft" onClick={onSample}>Try a sample family</button>
      <p className="note">
        Your budget is stored in our database in Mumbai. When you speak or type to the wallet, those words go to Sarvam to be understood. When it reads an answer aloud, the amounts in that answer go to Sarvam too. {joining && "By creating an account, you agree to this. "}Read the <a href="/privacy">privacy policy</a>, <a href="/data-policy">data policy</a> and <a href="/delete-data">how to delete your data</a>.
      </p>
    </>
  );
}
