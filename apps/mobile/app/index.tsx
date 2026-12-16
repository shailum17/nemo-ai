import Auth from "../src/Auth";
import Setup from "../src/Setup";
import { useApp } from "../src/store";
import { Page, Title, Card, Button, T } from "../src/ui";
import Nemo from "../src/nemo/Nemo";
export default function Home() {
  const { signed, logout, data, s, fmt } = useApp();
  if (!signed) return <Auth />;
  if (!data.complete) return <Setup />;
  return (
    <Page>
      <Title>Hi, {data.profile.name}</Title>
      <Nemo size={160} expression="wave" />
      <Card>
        <T>{s.flags.balance} balance</T>
        <Title>{fmt(s.left)}</Title>
      </Card>
      <Button title="Log out" onPress={() => logout()} />
    </Page>
  );
}
