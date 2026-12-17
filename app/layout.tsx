import type { Metadata, Viewport } from "next";
import { Sora, Figtree } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const display = Sora({ subsets: ["latin"], variable: "--font-display", weight: ["500", "600", "700"] });
const body = Figtree({ subsets: ["latin"], variable: "--font-body", weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "Pay&Serve — Visitor Check-in", template: "%s · Pay&Serve Visitors" },
  description: "Register your visit to the Pay&Serve office.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#2E6BF6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh bg-mist font-sans text-ink antialiased">
        {children}
        {/* PushAlert web push (service worker: public/sw.js) */}
        <Script
          id="pushalert"
          strategy="afterInteractive"
          src="https://cdn.pushalert.co/unified_9dab852d9df6e8f2fb7bcc4dd415645f.js"
        />
      </body>
    </html>
  );
}
