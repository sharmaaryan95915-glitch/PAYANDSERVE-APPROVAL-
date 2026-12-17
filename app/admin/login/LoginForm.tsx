"use client";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { TextField } from "@/components/ui/fields";
import { login } from "./actions";

export function LoginForm({ next, defaultEmail }: { next: string; defaultEmail: string }) {
  const [state, action, pending] = useActionState(login, { error: null });
  const [show, setShow] = useState(false);
  // Controlled so a failed attempt doesn't clear what was typed (React resets uncontrolled forms after an action).
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  return (
    <form action={action} className="mt-8 space-y-5">
      <input type="hidden" name="next" value={next} />
      <TextField label="Email" name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <div>
        <TextField label="Password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="button" onClick={() => setShow((s) => !s)} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-royal">
          {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          {show ? "Hide password" : "Show password"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="rounded-xl bg-coral/10 px-4 py-3 text-sm font-medium text-coral">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <LogIn className="h-5 w-5" aria-hidden />}
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
