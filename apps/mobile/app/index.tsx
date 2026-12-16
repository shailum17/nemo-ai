import Auth from "../src/Auth";
import Setup from "../src/Setup";
import { useApp } from "../src/store";
import Dashboard from "../src/Home";
export default function Home() {
  const { signed, data } = useApp();
  if (!signed) return <Auth />;
  if (!data.complete) return <Setup />;
  return <Dashboard />;
}
