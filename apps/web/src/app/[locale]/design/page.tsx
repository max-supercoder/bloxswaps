import ThemePicker from "@web/src/components/design/ThemePicker";

export const metadata = {
  title: "Design — Theme Lab",
  robots: { index: false, follow: false },
};

export default function DesignPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-8 py-16">
      <header className="mb-12 flex flex-col gap-3 border-b border-border pb-8">
        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/40">
          Internal · Debug
        </span>
        <h1 className="text-3xl font-semibold text-white">
          Design — Theme Lab
        </h1>
        <p className="max-w-2xl text-sm text-white/60">
          Working surface for picking the production theme. Click any swatch to
          apply it; selection persists locally and follows you around the rest
          of the site until you change it here again.
        </p>
      </header>

      <ThemePicker />
    </main>
  );
}
