import type { Metadata } from "next";
import { Geist, Geist_Mono, Paytone_One, Outfit } from "next/font/google";
import SessionProvider from "@/components/session-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap"
});

const paytone = Paytone_One({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-paytone",
  display: "swap"
});

export const metadata: Metadata = {
  title: "rents.app — Find Your Perfect Rental",
  description: "Discover PGs, flats, and shared accommodations near you. Map-based rental search made simple.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning={true}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable} ${paytone.variable} antialiased bg-background text-text`}
      >
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
