import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import PreferencesBoot from "./components/PreferencesBoot";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Project Lighthouse — AI Study Coach",
  description:
    "Understand school. Don't just finish it. Clear, step-by-step explanations for middle and high school students.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${fraunces.variable} ${sourceSans.variable}`}>
        <ClerkProvider>
          <PreferencesBoot />
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
