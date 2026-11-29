import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono, Paytone_One } from "next/font/google";
import SessionProvider from "@/components/session-provider";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], display: "swap" });
const paytone = Paytone_One({ variable: "--font-paytone", subsets: ["latin"], weight: "400", display: "swap" });

export const metadata: Metadata = {
  title: "rents.app — live where your life is",
  description:
    "Pin the places your days revolve around. rents.app maps every PG, flat and shared room in Bengaluru by real travel time, traffic included, and tells you whether the rent is fair.",
};

export const viewport: Viewport = {
  themeColor: "#0c0b0e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} ${paytone.variable} antialiased`}>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
