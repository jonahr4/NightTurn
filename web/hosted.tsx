// On the phone these routes (reached by a deep link) show the hosted page in the
// browser, so the policy text is never baked into the app.
import { openBrowserAsync } from 'expo-web-browser';
import { View } from 'react-native';
import { Button } from '../components/controls';
import { Empty } from '../components/layout';
import { SITE_URL } from '../lib/site';
import { space, useColors } from '../theme';

export function Hosted({ path, title }: { path: string; title: string }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.side, backgroundColor: c.bg }}>
      <Empty title={title} body="This page lives on the web, so it can be kept up to date.">
        <Button kind="primary" icon="external" title="Open in the browser" onPress={() => openBrowserAsync(`${SITE_URL}${path}`)} />
      </Empty>
    </View>
  );
}
