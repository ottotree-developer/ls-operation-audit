import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SyncProvider } from "@/components/providers/SyncProvider";
import { AppHeader, ContentFrame } from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/auth";
import { RoleProvider } from "@/components/providers/RoleProvider";

// One typeface for the whole app (Notion-like): Inter, bundled with the app (no Google Fonts request,
// so it also builds and runs on a company server without internet access to fonts.googleapis.com).
const inter = localFont({
  src: "./fonts/InterVariable-latin.woff2",
  variable: "--font-inter-ls",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LS Operation Audit",
  description: "Digital outlet audit checklist — offline-capable, with photo evidence and PDF reports.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();

  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SyncProvider>
          <RoleProvider me={user ? { id: user.id, name: user.name, role: user.role } : null}>
            {user && <AppHeader userEmail={user.email} role={user.role} />}
            {user ? (
              <ContentFrame>
                <main className="flex-1 flex flex-col mx-auto w-full max-w-3xl">{children}</main>
              </ContentFrame>
            ) : (
              <main className="flex-1 flex flex-col mx-auto w-full max-w-3xl">{children}</main>
            )}
          </RoleProvider>
        </SyncProvider>
      </body>
    </html>
  );
}
