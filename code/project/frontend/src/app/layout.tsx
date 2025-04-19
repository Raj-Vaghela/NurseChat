import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { ThemeAwareBackground } from "@/components/ui/theme-aware-background";
import { AuthProvider } from "@/lib/auth-context";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/components/ui/toast-context";
import Link from "next/link";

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
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <AuthProvider>
            <ToastProvider>
              <ThemeAwareBackground className="min-h-screen">
                <div className="min-h-screen">
                  <nav className="bg-white dark:bg-gray-900 shadow-sm">
                    <div className="max-w-6xl mx-auto px-4">
                      <div className="flex justify-between h-14">
                        <div className="flex">
                          <div className="flex-shrink-0 flex items-center">
                            <Link href="/" className="text-green-500 font-bold text-lg">
                              NurseChat
                            </Link>
                          </div>
                          <div className="hidden md:ml-6 md:flex md:space-x-6">
                            <Link href="/" className="inline-flex items-center px-1 pt-1 text-sm font-medium text-gray-600 hover:text-gray-800 dark:text-gray-300 dark:hover:text-white">
                              Chat
                            </Link>
                            <Link href="/voice-test" className="inline-flex items-center px-1 pt-1 text-sm font-medium text-gray-600 hover:text-gray-800 dark:text-gray-300 dark:hover:text-white">
                              Voice Test (GCP)
                            </Link>
                            <Link href="/voice-test-ai" className="inline-flex items-center px-1 pt-1 text-sm font-medium text-gray-600 hover:text-gray-800 dark:text-gray-300 dark:hover:text-white">
                              Voice Test (AI)
                            </Link>
                            <Link href="/voice-test-deepgram" className="inline-flex items-center px-1 pt-1 text-sm font-medium text-gray-600 hover:text-gray-800 dark:text-gray-300 dark:hover:text-white">
                              Live Transcription
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  </nav>
                  {children}
                  <div className="fixed bottom-3 right-3 z-40">
                    <div className="bg-amber-100/70 backdrop-blur-sm px-4 py-1.5 rounded-full shadow-sm flex items-center gap-1.5 border border-amber-200/50 text-xs dark:bg-gray-800/30 dark:border-gray-700/30">
                      <span className="font-medium text-gray-800 dark:text-gray-200">made with</span>
                      <span className="text-red-500 dark:text-red-400">❤</span>
                      <span className="font-medium text-gray-800 dark:text-gray-200">by</span>
                      <span className="font-bold text-gray-900 dark:text-gray-100">Raj Vaghela</span>
                    </div>
                  </div>
                </div>
              </ThemeAwareBackground>
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
