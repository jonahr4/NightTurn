import { openBrowserAsync } from 'expo-web-browser';
import { Fragment, useState } from 'react';
import { Row, Screen, Section } from '../components/layout';
import { Icon } from '../components/Icon';
import { Overlaps } from '../components/Overlaps';
import { Text } from '../components/Text';
import { backupLine, backupStatus } from '../lib/backup';
import { backUpNow } from '../lib/backupFile';
import { saveCoverData } from '../lib/covers';
import { libraryCSV, notesMarkdown, sessionsCSV } from '../lib/csv';
import { dayOf } from '../lib/dates';
import { importGoodreads, importLibrary } from '../lib/db/import';
import { pickText, shareText } from '../lib/files';
import { plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { enrich } from '../lib/library';
import { openOverlaps } from '../lib/sync/overlaps';
import { libraryPlace, syncView } from '../lib/syncStatus';
import { act, useLib, useStore } from '../lib/store';
import { useColors } from '../theme';

/** What an export or import said, and the title of the row it came from. */
type Notice = { from: string; text: string; bad?: boolean } | null;

/** Goodreads' Import and export page; the library export is only offered on the website. */
const GOODREADS_EXPORT = 'https://www.goodreads.com/review/import';

export default function SettingsData() {
  const lib = useLib();
  const c = useColors();
  const cloud = useStore((s) => s.cloud);
  const build = useStore((s) => s.build);
  const report = useStore((s) => s.sync);
  const syncedAt = useStore((s) => s.syncedAt);
  const [notice, setNotice] = useState<Notice>(null);
  const name = (kind: string, ext: string) => `nightturn-${kind}-${dayOf()}.${ext}`;
  const backup = backupStatus(lib.sessions, lib.settings.backup, dayOf());
  const view = syncView({ cloud, build, report, syncedAt });
  const place = libraryPlace({ cloud, report, syncedAt });
  const twice = openOverlaps(lib.sessions, lib.settings.overlaps_ok);

  /** Runs an export, showing why it failed under its row. */
  const send = async (from: string, run: () => Promise<void>) => {
    setNotice(null);
    try {
      await run();
    } catch (e) {
      setNotice({ from, text: e instanceof Error ? e.message : String(e), bad: true });
    }
  };

  /** Runs an import, saying what came in under its row. */
  const bring = async (from: string, types: string[], run: (text: string) => string) => {
    setNotice(null);
    try {
      const text = await pickText(types);
      if (text === null) return;
      setNotice({ from, text: run(text) });
      haptic.record();
      enrich();
    } catch (e) {
      setNotice({ from, text: e instanceof SyntaxError ? "That file isn't readable JSON." : e instanceof Error ? e.message : String(e), bad: true });
    }
  };

  const fromBackup = (from: string) =>
    bring(from, ['application/json'], (text) => {
      const data = JSON.parse(text);
      const r = act((db) => importLibrary(db, data, saveCoverData));
      const added = r.books + r.sessions + r.notes;
      const skipped = r.skipped ? ` ${plural(r.skipped, 'unreadable entry', 'unreadable entries')} skipped.` : '';
      return (added ? `Added ${plural(r.books, 'book')}, ${plural(r.sessions, 'session')} and ${plural(r.notes, 'note')}.` : 'Nothing new in that file.') + skipped;
    });

  const fromGoodreads = (from: string) =>
    bring(from, ['text/csv', 'text/comma-separated-values', 'public.comma-separated-values-text'], (text) => {
      const r = act((db) => importGoodreads(db, text));
      return r.books ? `Imported ${plural(r.books, 'book')}${r.notes ? ` and ${plural(r.notes, 'review')} as notes` : ''}.` : 'No new books in that file.';
    });

  /** A row that moves a file, with what it said right under it, where the reader is looking: under the whole list it was off a small screen. */
  const fileRow = (icon: 'share' | 'import', title: string, note: string, run: (from: string) => void) => (
    <Fragment key={title}>
      <Row onPress={() => run(title)} label={title} trailing={<Icon name={icon} size={16} color={c.dim} />}>
        <Text>{title}</Text>
        <Text variant="caption">{note}</Text>
      </Row>
      {notice?.from === title ? (
        <Text color={notice.bad ? 'bad' : 'good'} accessibilityLiveRegion="polite">
          {notice.text}
        </Text>
      ) : null}
    </Fragment>
  );
  const out = (title: string, note: string, run: () => Promise<void>) => fileRow('share', title, note, (from) => send(from, run));
  const into = (title: string, note: string, run: (from: string) => void) => fileRow('import', title, note, run);

  return (
    <Screen>
      <Section title="iCloud sync" first>
        <Text variant="heading" color={view.tone === 'bad' ? 'bad' : view.tone === 'good' ? 'good' : 'ink'}>
          {view.title}
        </Text>
        <Text color="dim" accessibilityLiveRegion="polite">
          {view.detail}
        </Text>
        <Text variant="caption" color={backup.remind ? 'accent' : 'dim'}>
          {backupLine(backup, place)}
        </Text>
      </Section>

      <Overlaps list={twice} />

      <Section
        title="Export and import"
        note={`${
          place === 'icloud'
            ? 'Your library is also in your own iCloud. What you delete here is deleted there too, so export now and then and keep a copy somewhere safe.'
            : 'Without iCloud, everything is stored only on this device, so export now and then and keep a copy somewhere safe.'
        } Importing the same file twice adds nothing the second time.`}
      >
        {out('Everything', 'A full backup you can import again (JSON)', () => backUpNow())}
        {out('Sessions', 'Spreadsheet (CSV)', () => shareText(name('sessions', 'csv'), sessionsCSV(useStore.getState().lib), 'text/csv', 'public.comma-separated-values-text'))}
        {out('Library', 'Spreadsheet (CSV)', () => shareText(name('library', 'csv'), libraryCSV(useStore.getState().lib), 'text/csv', 'public.comma-separated-values-text'))}
        {out('Notes and quotes', 'Markdown', () => shareText(name('notes', 'md'), notesMarkdown(useStore.getState().lib), 'text/markdown', 'net.daringfireball.markdown'))}
        {into('Import a backup', 'A NightTurn JSON file', fromBackup)}
        {into('Import from Goodreads', 'Pick the file from Goodreads\u2019 Export library. Reviews become notes.', fromGoodreads)}
        <Row onPress={() => openBrowserAsync(GOODREADS_EXPORT)} label="Get your Goodreads export, opens the Goodreads website" chevron>
          <Text color="accent">Get your Goodreads export</Text>
          <Text variant="caption">The Goodreads app can't export, so this opens their website. Tap Export library, wait for the link, then download the file.</Text>
        </Row>
      </Section>
    </Screen>
  );
}
