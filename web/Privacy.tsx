import { SUPPORT_EMAIL } from '../lib/site';
import { H1, H2, P, Page } from './Page';

export default function Privacy() {
  return (
    <Page title="Privacy policy: NightTurn">
      <H1>Privacy policy</H1>
      <P dim>Effective December 22, 2026.</P>
      <P>NightTurn collects no data. Your reading data is stored on your device and, if you use iCloud, in your own private iCloud. It is never sent to us, and we have no way to see it.</P>

      <H2>What stays on your device</H2>
      <P>Your books, reading sessions, lap times, notes, quotes, ratings, goals and settings are kept in a database inside the app on your phone. There are no accounts and there is no NightTurn server.</P>

      <H2>iCloud sync</H2>
      <P>If your device is signed in to iCloud, NightTurn keeps the same library on each of your devices by storing a copy in your private iCloud database (Apple&apos;s CloudKit). That copy belongs to your Apple Account and is held by Apple under Apple&apos;s own privacy policy. We cannot read it. To stop syncing, turn NightTurn off in your device&apos;s iCloud settings. What you delete in the app is deleted from iCloud too. Deleting the app does not delete the iCloud copy; you can remove it from your iCloud storage settings.</P>

      <H2>Who receives your data</H2>
      <P>Nobody but you and, for the iCloud copy, Apple. No third party receives your data, and the app contains no analytics, advertising, crash reporting or tracking software.</P>

      <H2>Book lookups</H2>
      <P>When you search for a book, browse a genre, see recommendations or load a cover, the app asks Open Library (openlibrary.org, run by the Internet Archive) for it. To find the exact edition behind an ISBN, its cover and its reader ratings, the app also asks Google Books (books.google.com and googleapis.com). For a book's cover, it also asks Apple's book search (itunes.apple.com) for the publisher's artwork, and loads that image from Apple. Those requests contain what is needed to answer them, such as your search words, a book title, an author, a subject or an ISBN, and, as with any web request, your IP address. They do not contain your reading history, sessions or notes. Open Library handles its requests under the Internet Archive's own privacy policy, Google Books under Google's, and Apple's book search under Apple's. Links to Goodreads open in your browser only when you tap them. Without a connection the app keeps working.</P>

      <H2>The camera</H2>
      <P>If you scan a book&apos;s barcode, the camera is used only to read the ISBN. Nothing is recorded or kept.</P>

      <H2>Backups and exports</H2>
      <P>If you have iCloud or computer backups turned on for your phone, the app's data can be included in them. That backup is managed by you and Apple. When you export your data, the file goes only where you choose to send it.</P>

      <H2>Deleting your data</H2>
      <P>You can delete individual sessions, notes and books inside the app. A book with logged sessions can be deleted once those sessions are deleted. Deleting the app deletes its data from that device; see iCloud sync above for the iCloud copy.</P>

      <H2>This website</H2>
      <P>These pages set no cookies and load no trackers or analytics. The company hosting them may keep ordinary server logs.</P>

      <H2>Changes and questions</H2>
      <P>If this policy changes, the new version will be posted here with a new date. Questions: {SUPPORT_EMAIL}</P>
    </Page>
  );
}
