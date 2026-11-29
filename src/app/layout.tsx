import './globals.css';

export const metadata = {
  title: "CareerOS AI — From Career Confusion to Career Readiness",
  description: "AI-powered adaptive career intelligence and development platform for students."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        {children}
      </body>
    </html>
  );
}
