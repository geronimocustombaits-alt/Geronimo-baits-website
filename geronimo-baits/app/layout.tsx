import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import Tracker from "./components/Tracker";
import { FloatingCartButton } from "./components/CartButton";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Brand fonts, stored in app/fonts so they never depend on Google Fonts.
// Anton: tall, heavy headings. Barlow Condensed: labels, buttons, prices.
const display = localFont({
  src: "./fonts/anton.woff2",
  variable: "--font-anton",
  weight: "400",
  display: "swap",
});

const condensed = localFont({
  src: [
    { path: "./fonts/barlow-condensed-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/barlow-condensed-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-barlow",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const description =
  "Hand-poured soft plastic bass baits, made in South Africa. Apache Sticks, Warcraws, Warvipers and Warbombs — built to hunt. Delivered to your nearest PUDO locker.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Geronimo Baits | Handmade Soft Plastic Baits, South Africa",
    template: "%s | Geronimo Baits",
  },
  description,
  keywords: [
    "soft plastic baits",
    "bass fishing South Africa",
    "handmade fishing lures",
    "Geronimo Baits",
    "bass lures",
  ],
  openGraph: {
    type: "website",
    locale: "en_ZA",
    siteName: "Geronimo Baits",
    title: "Geronimo Baits | Built to Hunt",
    description,
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Geronimo Baits" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Geronimo Baits | Built to Hunt",
    description,
    images: ["/og-image.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable} ${condensed.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Tracker />
        {children}
        <FloatingCartButton />
      </body>
    </html>
  );
}
