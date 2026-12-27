import "@fontsource-variable/geist";
import "@fontsource/barlow-condensed/700-italic.css";
import "./globals.css";
export const metadata = {
  title: "FITLOG • Personal fitness",
  description: "Your private fitness journal",
  robots: { index: false, follow: false },
};
export const viewport = { themeColor: "#0c0e10", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
