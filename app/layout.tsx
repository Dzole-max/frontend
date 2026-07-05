import type { Metadata } from "next";
import { IBM_Plex_Mono, Inter, Space_Grotesk } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
});
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const plexMono = IBM_Plex_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-plex-mono",
});

export const metadata: Metadata = {
  title: "Quorum — synthetic consumer panels",
  description:
    "Simulate survey populations of LLM respondents and validate them against real data.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${spaceGrotesk.variable} ${inter.variable} ${plexMono.variable} min-h-screen`}
      >
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-8 px-6">
            <Link href="/" className="flex items-center gap-2.5">
              <QuorumMark />
              <span className="font-display text-lg font-semibold tracking-tight">
                Quorum
              </span>
            </Link>
            <nav className="flex items-center gap-6 text-sm text-ink-2">
              <Link href="/" className="hover:text-ink">
                Studies
              </Link>
              <Link href="/panels/new" className="hover:text-ink">
                New audience
              </Link>
              <Link href="/validation" className="hover:text-ink">
                Validation lab
              </Link>
            </nav>
            <div className="ml-auto">
              <ModeBadge />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}

function QuorumMark() {
  // 3x3 dot grid — a tiny population.
  const dots = [];
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 3; x++)
      dots.push(
        <circle
          key={`${x}${y}`}
          cx={4 + x * 7}
          cy={4 + y * 7}
          r={x === 1 && y === 1 ? 3 : 2.1}
          fill={x === 1 && y === 1 ? "var(--ultra)" : "var(--ink)"}
        />,
      );
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      {dots}
    </svg>
  );
}

async function ModeBadge() {
  // Surfaces MOCK mode so simulated data is never mistaken for research output.
  try {
    const res = await fetch("http://127.0.0.1:8000/api/health", {
      cache: "no-store",
    });
    const health = (await res.json()) as { mock_llm: boolean };
    if (health.mock_llm) {
      return (
        <span className="rounded-full border border-warn/40 bg-[#fdf3e0] px-3 py-1 text-xs font-medium text-warn">
          Simulated mode — mock LLM, not research data
        </span>
      );
    }
    return null;
  } catch {
    return (
      <span className="rounded-full border border-line px-3 py-1 text-xs text-ink-3">
        Backend offline
      </span>
    );
  }
}
