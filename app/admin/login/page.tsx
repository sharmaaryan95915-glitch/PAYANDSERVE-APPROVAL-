import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "./LoginForm";
import { Logo } from "@/components/Logo";
import { redirect } from "next/navigation";
import { alreadySignedIn } from "./actions";

export const metadata: Metadata = { title: "Staff sign-in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith("/admin") && !sp.next.startsWith("//") ? sp.next : "/admin";
  if (await alreadySignedIn()) redirect(next);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo tone="light" sub="Visitor management" />
        <Image src="/payandserve-logo.png" alt="" width={560} height={560} className="pointer-events-none absolute -bottom-24 -right-24 opacity-90" aria-hidden />
        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight">Everyone who walks in, accounted for.</h1>
          <p className="mt-4 text-lg text-white/70">Live check-ins, visitor history and reports for the Pay&amp;Serve office.</p>
        </div>
      </section>
      <section className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden">
            <Logo sub="Visitor management" />
          </div>
          <h2 className="mt-10 text-3xl font-bold lg:mt-0">Staff sign-in</h2>
          <p className="mt-2 text-ink-soft">For reception and admin team members only.</p>
          <LoginForm next={next} defaultEmail={process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? ""} />
        </div>
      </section>
    </div>
  );
}
