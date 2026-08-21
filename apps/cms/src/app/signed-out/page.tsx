/// Where the session gate sends anyone without content access. Deliberately says nothing about
/// what exists behind it.
export default function SignedOutPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-2 px-6 py-24 text-center">
      <h1 className="font-semibold text-xl">Not signed in</h1>
      <p className="text-sm text-white/60">
        Sign in to BloxSwaps with a content account, then reload this page.
      </p>
    </main>
  );
}
