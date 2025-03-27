import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { BackgroundGradientAnimation } from "@/components/ui/background-gradient-animation";

const geist = Geist({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "NurseChat",
  description: "Your personal healthcare companion, available 24/7 to assist with medical inquiries and support",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geist.className} overflow-hidden`}>
        <BackgroundGradientAnimation
          firstColor="22, 163, 74"     // green-600
          secondColor="37, 99, 235"    // blue-600
          thirdColor="250, 204, 21"    // yellow-400
          fourthColor="234, 88, 12"    // saffron (amber-600)
          fifthColor="139, 92, 246"    // purple-500
          interactive={false}
          className="min-h-screen"
        >
          <div className="min-h-screen">
            {children}
            <div className="fixed bottom-3 right-3 z-50">
              <div className="bg-amber-100/70 backdrop-blur-sm px-4 py-1.5 rounded-full shadow-sm flex items-center gap-1.5 border border-amber-200/50 text-xs">
                <span className="font-medium text-gray-800">made with</span>
                <span className="text-red-500">❤</span>
                <span className="font-medium text-gray-800">by</span>
                <span className="font-bold text-gray-900">Raj Vaghela</span>
              </div>
            </div>
          </div>
        </BackgroundGradientAnimation>
      </body>
    </html>
  );
}
