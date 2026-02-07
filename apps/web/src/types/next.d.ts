import "next";

declare module "next" {
  interface LayoutProps {
    children: React.ReactNode;
    params?: Promise<{
      locale: Locale;
    }>;
  }
}
