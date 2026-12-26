import type { Metadata, Viewport } from "next";
import { anton, dancingScript } from "@/lib/fonts";
import "./globals.css";

import { LanguageProvider } from "@/context/LanguageContext";
import { ThemeSettingsProvider } from "@/context/ThemeSettingsContext";
import { AuthProvider } from "@/context/AuthContext";
import { ProjectFilterProvider } from "@/context/ProjectFilterContext";
import { ObservationsProvider } from "@/context/ObservationsContext";
import { HsePassportProvider } from "@/context/HsePassportContext";
import { WeeklyKpiProvider } from "@/context/WeeklyKpiContext";
import { IncidentsProvider } from "@/context/IncidentsContext";
import { EditRequestsProvider } from "@/context/EditRequestsContext";
import { PermitProvider } from "@/context/PermitContext";
import { ChecklistSubmissionProvider } from "@/context/ChecklistSubmissionContext";
import PwaRegister from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: "First Fix HSE",
  description: "First Fix HSE — Health, Safety & Environment management",
  // Install manifest of the full system (public/manifest.webmanifest). The phone
  // app (/m) uses its own (public/mobile.webmanifest), set in app/m/layout.tsx.
  // Proves to Google Search Console that this site is ours; keep it.
  verification: { google: "CctQZV1Y5wJ5U_KZ3oH5GwHGbF-CuqCX7rdT3HAKTV8" },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/logo-icon.png",
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "First Fix HSE",
  },
};

export const viewport: Viewport = {
  themeColor: "#F36F24",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" dir="ltr" className={`${anton.variable} ${dancingScript.variable}`}>
      <body className="bg-app-base font-sans antialiased">
        <PwaRegister />
        <ThemeSettingsProvider>
          <LanguageProvider>
            <AuthProvider>
              <ProjectFilterProvider>
              <ObservationsProvider>
                <HsePassportProvider>
                  <WeeklyKpiProvider>
                    <IncidentsProvider>
                      <EditRequestsProvider>
                        <PermitProvider>
                          <ChecklistSubmissionProvider>{children}</ChecklistSubmissionProvider>
                        </PermitProvider>
                      </EditRequestsProvider>
                    </IncidentsProvider>
                  </WeeklyKpiProvider>
                </HsePassportProvider>
              </ObservationsProvider>
              </ProjectFilterProvider>
            </AuthProvider>
          </LanguageProvider>
        </ThemeSettingsProvider>
      </body>
    </html>
  );
}
