import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button } from '../components/controls';
import { Empty } from '../components/layout';
import { space, useColors } from '../theme';

export default function NotFound() {
  const router = useRouter();
  const c = useColors();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: space.side, backgroundColor: c.bg }}>
      <Empty title="Nothing on this page">
        <Button title="Go to Tonight" onPress={() => router.replace('/')} />
      </Empty>
    </View>
  );
}
