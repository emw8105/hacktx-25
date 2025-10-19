import type { Metadata } from "next";
import { Lexend_Deca } from "next/font/google";
import "./globals.css";

const lexendDeca = Lexend_Deca({
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal"],
  variable: "--font-lexend-deca",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Cosmic Voice - AI-Powered Music Generation",
  description: "Building with entrepreneurs to conquer the unknown. Transform visual motion into live soundscapes using advanced AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="bg-slate-950">
      <body
        className={`${lexendDeca.variable} font-sans antialiased bg-slate-950 min-h-screen`}
      >
        {children}
      </body>
    </html>
  );
}
