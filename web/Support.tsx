import { Linking } from 'react-native';
import { Text } from 'react-native';
import { SUPPORT_EMAIL } from '../lib/site';
import { c, H1, H2, P, Page } from './Page';

const FAQ: [string, string][] = [
  ['How does the timer work?', 'Start it from Tonight or from a book. Tap Lap each time you reach the page shown on the button, then Stop and say what page you finished on. You can pause, undo a lap, restart a lap or change the lap size at any point.'],
  ['What if the app closes while the timer is running?', 'The session is saved on your phone as you go. Open Marginalia again and it offers to resume or save it. If you fell asleep, set the real reading time when you save.'],
  ['I logged something wrong.', 'Open History, tap the session and edit or delete it. Editing a session clears its lap splits. Deleting one moves your bookmark back.'],
  ['Where do finish estimates come from?', 'From your own timed pace and how often you have been reading. When there is not enough to go on, Marginalia says so instead of guessing.'],
  ['Can I bring my Goodreads library?', 'Yes. Export your library from Goodreads as a CSV file, then choose Import from Goodreads in Settings. Importing the same file again adds nothing.'],
  ['How do I back up or move my data?', 'Settings has Export everything (JSON), plus CSV files for sessions and books and a Markdown file of your notes. Import the JSON file on a new phone to restore it.'],
  ['Does it work offline?', 'Yes. Only searching for new books, recommendations and covers you have not seen yet need a connection.'],
  ['Why can I not delete a book?', 'It has reading sessions. Delete those first, or leave it on the Read shelf.'],
];

export default function Support() {
  return (
    <Page title="Support: Marginalia">
      <H1>Support</H1>
      <P>
        Something broken or confusing? Write to{' '}
        <Text accessibilityRole="link" style={{ color: c.accent, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
          {SUPPORT_EMAIL}
        </Text>
        .
      </P>
      {FAQ.map(([q, a]) => (
        <FaqItem key={q} q={q} a={a} />
      ))}
    </Page>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  return (
    <>
      <H2>{q}</H2>
      <P>{a}</P>
    </>
  );
}
