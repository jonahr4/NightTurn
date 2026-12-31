// The Discover book sheet. It holds a stack: the first book has the sheet's own close button, and whatever
// is opened from it (the author's books, a series, another book, your copy) slides in on top with a back
// arrow, plus a close button that shuts the whole sheet.
import { Stack } from 'expo-router';
import { IconButton } from '../components/controls';
import { InBookSheet } from '../components/places';
import { useColors } from '../theme';

export default function FoundLayout() {
  const c = useColors();
  return (
    <InBookSheet.Provider value>
      <Stack
        screenOptions={({ navigation, route }) => {
          const page = route.name === '[work]' ? c.surface : c.bg;
          return {
            title: '',
            headerShown: navigation.getState().routes[0]?.key !== route.key,
            headerStyle: { backgroundColor: page },
            headerTintColor: c.accent,
            headerShadowVisible: false,
            headerBackTitle: 'Back',
            headerBackButtonDisplayMode: 'minimal',
            headerRight: () => <IconButton icon="close" label="Close" onPress={() => navigation.getParent()?.goBack()} />,
            contentStyle: { backgroundColor: page },
          };
        }}
      />
    </InBookSheet.Provider>
  );
}
