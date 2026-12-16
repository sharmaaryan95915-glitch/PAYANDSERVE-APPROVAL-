"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { TextField } from "@/components/ui/fields";

export function LoginForm({ next, defaultEmail, notAdmin }: { next: string; defaultEmail: string; notAdmin: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(notAdmin ? "This account isn’t registered as an admin. Ask the system owner to add it." : null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setError(error.message === "Invalid login credentials" ? "That email and password don’t match. Check them and try again." : error.message);
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError("Sign-in is unavailable. Check that Supabase is configured.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
      <TextField label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <div>
        <TextField
          label="Password"
          type={show ? "text" : "password"}
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="button" onClick={() => setShow((s) => !s)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-royal">
          {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          {show ? "Hide password" : "Show password"}
        </button>
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-coral/10 px-4 py-3 text-sm font-medium text-coral">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy || !email || !password} className="btn-primary w-full">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <LogIn className="h-5 w-5" aria-hidden />}
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
