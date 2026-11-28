import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/anek-latin/standard.css";
import "@fontsource-variable/anek-devanagari/standard.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans-devanagari/400.css";
import "@fontsource/ibm-plex-sans-devanagari/500.css";
import "@fontsource/ibm-plex-sans-devanagari/600.css";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { DevPanel } from "@/components/DevPanel";
import { StatusTray } from "@/components/StatusTray";

export const metadata: Metadata = {
  title: "Cura",
  description: "Voice-first clinical notes for Indian OPDs. The doctor talks to the patient; Cura writes the notes.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#e6ede6",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <AppShell>
          {children}
          <StatusTray />
          <DevPanel />
        </AppShell>
      </body>
    </html>
  );
}
