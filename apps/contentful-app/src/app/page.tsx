import Sidebar from "./Sidebar";

// The Contentful App SDK handshake only exists inside the editor iframe.
export const dynamic = "force-static";

export default function Page() {
  return <Sidebar />;
}
