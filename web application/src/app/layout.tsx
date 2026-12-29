import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Jana Vaani API",
  description: "Backend API for Jana Vaani (Track 02 — Panchayat Raj & Rural Development)",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "2rem" }}>
        {children}
      </body>
    </html>
  );
}
