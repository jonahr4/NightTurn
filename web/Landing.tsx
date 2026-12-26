import { View } from 'react-native';
import { space } from '../theme/tokens';
import { A, c, H1, H2, Logo, P, Page } from './Page';

export default function Landing() {
  return (
    <Page title="NightTurn: a private reading stopwatch">
      <Logo size={96} tile />
      <H1>A reading stopwatch for one person.</H1>
      <P>Start it when you open the book. Tap Lap every ten pages. NightTurn keeps your pace, your streak and your notes, and tells you honestly when you will finish.</P>
      <P dim>Made for iPhone and iPad, for reading in bed with one thumb. <A href="https://apps.apple.com/app/nightturn/id6850059398">Download it on the App Store</A>.</P>

      <View style={{ borderTopWidth: 1, borderColor: c.line, marginTop: space.lg }} />
      <H2>Time yourself, gently</H2>
      <P>Lap splits against your own usual pace, record callouts, and a short recap when you stop. If the app closes mid-session, the timer is still there when you come back.</P>
      <H2>Read like you used to</H2>
      <P>Pick the year you read the most. NightTurn draws a shelf with a spine for every book from that year and lights them as you finish new ones.</P>
      <H2>Yours alone</H2>
      <P>No account, no server, no analytics, no ads. Your library lives on your iPhone, works without a connection, and exports whenever you like. If you use iCloud, it also syncs through your own private iCloud. Book details and covers come from Open Library.</P>
      <P>
        <A href="/privacy">Read the privacy policy</A>
      </P>
    </Page>
  );
}
