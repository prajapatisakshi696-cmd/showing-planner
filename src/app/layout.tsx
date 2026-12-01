import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OpenDoor — Showing Planner",
  description: "Weather-smart open house and property showing plans for the Greater Toronto Area.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
