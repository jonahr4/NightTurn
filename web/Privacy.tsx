import { SUPPORT_EMAIL } from '../lib/site';
import { H1, H2, P, Page } from './Page';

export default function Privacy() {
  return (
    <Page title="Privacy policy: Marginalia">
      <H1>Privacy policy</H1>
      <P dim>Effective December 8, 2026.</P>
      <P>Marginalia collects no data. All of your reading data is stored only on your device and is never transmitted to us or to anyone else.</P>

      <H2>What stays on your device</H2>
      <P>Your books, reading sessions, lap times, notes, quotes, ratings, goals and settings are kept in a database inside the app on your phone. There are no accounts and there is no Marginalia server.</P>

      <H2>Who receives your data</H2>
      <P>Nobody. No third party receives your data, and the app contains no analytics, advertising, crash reporting or tracking software.</P>

      <H2>Book lookups</H2>
      <P>When you search for a book, browse a genre, see recommendations or load a cover, the app asks Open Library (openlibrary.org, run by the Internet Archive) for it. That request contains what is needed to answer it, such as your search words, a book title, an author, a subject or an ISBN, and, as with any web request, your IP address. It does not contain your reading history, sessions or notes. Open Library handles those requests under the Internet Archive's own privacy policy. Without a connection the app keeps working.</P>

      <H2>Backups and exports</H2>
      <P>If you have iCloud or computer backups turned on for your phone, the app's data can be included in them. That backup is managed by you and Apple. When you export your data, the file goes only where you choose to send it.</P>

      <H2>Deleting your data</H2>
      <P>Deleting the app deletes its data from your device. You can also delete individual sessions, notes and books inside the app. A book with logged sessions can be deleted once those sessions are deleted.</P>

      <H2>This website</H2>
      <P>These pages set no cookies and load no trackers or analytics. The company hosting them may keep ordinary server logs.</P>

      <H2>Changes and questions</H2>
      <P>If this policy changes, the new version will be posted here with a new date. Questions: {SUPPORT_EMAIL}</P>
    </Page>
  );
}
