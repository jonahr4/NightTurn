import { openBrowserAsync } from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Segments } from '../components/controls';
import { Row, Screen, Section } from '../components/layout';
import { Wordmark } from '../components/Mark';
import { Text } from '../components/Text';
import { backupLine, backupStatus, markBackedUp } from '../lib/backup';
import { readCoverData, saveCoverData } from '../lib/covers';
import { libraryCSV, notesMarkdown, sessionsCSV } from '../lib/csv';
import { dayOf } from '../lib/dates';
import { exportLibrary, importGoodreads, importLibrary } from '../lib/db/import';
import { setLapPages, setSetting, unhideAll } from '../lib/db/write';
import { pickText, shareText } from '../lib/files';
import { plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { enrich } from '../lib/library';
import { SITE_URL } from '../lib/site';
import { act, useLib, useStore } from '../lib/store';
import { benchmarkOf } from '../lib/trends';
import { LAP_SIZES, type ThemeName } from '../lib/types';
import { CustomLook } from '../components/CustomLook';
import { DEFAULT_LOOK } from '../theme/custom';
import { space } from '../theme';

type Notice = { text: string; bad?: boolean } | null;

export default function Settings() {
  const lib = useLib();
  const router = useRouter();
  const [exported, setExported] = useState<Notice>(null);
  const [imported, setImported] = useState<Notice>(null);
  const { goals } = lib.settings;
  const mark = benchmarkOf(lib);
  const name = (kind: string, ext: string) => `nightturn-${kind}-${dayOf()}.${ext}`;

  const backup = backupStatus(lib.sessions, lib.settings.backup, dayOf());
  const share = async (file: string, content: () => string, mime: string, uti: string, full = false) => {
    setExported(null);
    try {
      await shareText(file, content(), mime, uti);
      if (full) act((db) => markBackedUp(db));
    } catch (e) {
      setExported({ text: e instanceof Error ? e.message : String(e), bad: true });
    }
  };

  const bring = async (types: string[], run: (text: string) => string) => {
    setImported(null);
    try {
      const text = await pickText(types);
      if (text === null) return;
      setImported({ text: run(text) });
      haptic.record();
      enrich();
    } catch (e) {
      setImported({ text: e instanceof SyntaxError ? "That file isn't readable JSON." : e instanceof Error ? e.message : String(e), bad: true });
    }
  };

  const fromBackup = () =>
    bring(['application/json'], (text) => {
      const data = JSON.parse(text);
      const r = act((db) => importLibrary(db, data, saveCoverData));
      const added = r.books + r.sessions + r.notes;
      const skipped = r.skipped ? ` ${plural(r.skipped, 'unreadable entry').replace('entrys', 'entries')} skipped.` : '';
      return (added ? `Added ${plural(r.books, 'book')}, ${plural(r.sessions, 'session')} and ${plural(r.notes, 'note')}.` : 'Nothing new in that file.') + skipped;
    });

  const fromGoodreads = () =>
    bring(['text/csv', 'text/comma-separated-values', 'public.comma-separated-values-text'], (text) => {
      const r = act((db) => importGoodreads(db, text));
      return r.books ? `Imported ${plural(r.books, 'book')}${r.notes ? ` and ${plural(r.notes, 'review')} as notes` : ''}.` : 'No new books in that file.';
    });

  return (
    <Screen>
      <Section title="Appearance" note={lib.settings.theme === 'custom' ? 'Start from a base, then pick the accent and how bright the text is.' : 'Ember is true black with little blue light, for a dark room.'} first>
        <Segments<ThemeName> label="Appearance" options={[['night', 'Night'], ['ember', 'Ember'], ['paper', 'Paper'], ['custom', 'Custom']]} value={lib.settings.theme} onChange={(theme) =>
            act((db) => {
              // The first time, Custom starts from the base you were on.
              if (theme === 'custom' && !lib.settings.custom && lib.settings.theme !== 'custom') setSetting(db, 'custom', { ...DEFAULT_LOOK, base: lib.settings.theme });
              setSetting(db, 'theme', theme);
            })
          }
        />
        {lib.settings.theme === 'custom' ? <CustomLook look={lib.settings.custom ?? DEFAULT_LOOK} /> : null}
      </Section>

      <Section title="Reading">
        <Text variant="label">Default pages per lap</Text>
        <Segments label="Default pages per lap" options={LAP_SIZES.map((n) => [n, String(n)])} value={lib.settings.lap_pages} onChange={(n) => act((db) => setLapPages(db, n))} />
        <View>
          <Row onPress={() => router.push('/goals')} label="Reading goals" chevron>
            <Text>Goals</Text>
            <Text variant="caption">
              {goals.books_year || goals.pages_day
                ? [goals.books_year ? `${goals.books_year} books a year` : '', goals.pages_day ? `${goals.pages_day} pages a night` : ''].filter(Boolean).join(', ')
                : 'None set'}
            </Text>
          </Row>
          <Row onPress={() => router.push('/benchmark')} label="Benchmark year" chevron>
            <Text>Benchmark</Text>
            <Text variant="caption">{mark.books ? `${plural(mark.books, 'book')} in ${mark.year}` : 'No comparison'}</Text>
          </Row>
        </View>
        {lib.hidden.length ? <Button kind="text" title={`Bring back ${lib.hidden.length} hidden picks`} onPress={() => act(unhideAll)} /> : null}
      </Section>

      <Section title="Take your data with you" note="Everything is stored only on this phone. Export now and then and keep a copy somewhere safe.">
        <Button
          kind="primary"
          icon="share"
          title="Export everything (JSON)"
          onPress={() => share(name('backup', 'json'), () => JSON.stringify(exportLibrary(useStore.getState().lib, readCoverData), null, 2), 'application/json', 'public.json', true)}
        />
        <Text variant="caption" color={backup.remind ? 'accent' : 'dim'}>
          {backupLine(backup)}
        </Text>
        <Button title="Sessions as CSV" onPress={() => share(name('sessions', 'csv'), () => sessionsCSV(useStore.getState().lib), 'text/csv', 'public.comma-separated-values-text')} />
        <Button title="Library as CSV" onPress={() => share(name('library', 'csv'), () => libraryCSV(useStore.getState().lib), 'text/csv', 'public.comma-separated-values-text')} />
        <Button title="Notes and quotes as Markdown" onPress={() => share(name('notes', 'md'), () => notesMarkdown(useStore.getState().lib), 'text/markdown', 'net.daringfireball.markdown')} />
        {exported ? <Text color={exported.bad ? 'bad' : 'good'}>{exported.text}</Text> : null}
      </Section>

      <Section title="Bring data in" note="Importing the same file twice adds nothing the second time.">
        <Button icon="import" title="Import a backup (JSON)" onPress={fromBackup} />
        <Button icon="import" title="Import from Goodreads (CSV)" onPress={fromGoodreads} />
        <Text variant="caption">In Goodreads: My Books, Import and export, Export library. Books you already have are left as they are. Reviews become notes.</Text>
        {imported ? (
          <Text color={imported.bad ? 'bad' : 'good'} accessibilityLiveRegion="polite">
            {imported.text}
          </Text>
        ) : null}
      </Section>

      <Section title="About" note="No account, no server, no analytics. The only thing sent from this phone is book lookups to Open Library.">
        <View>
          <Row onPress={() => openBrowserAsync(`${SITE_URL}/privacy`)} label="Privacy policy, opens in the browser" chevron>
            <Text>Privacy policy</Text>
          </Row>
          <Row onPress={() => openBrowserAsync(`${SITE_URL}/support`)} label="Support, opens in the browser" chevron>
            <Text>Support</Text>
          </Row>
          <Row onPress={() => openBrowserAsync('https://openlibrary.org')} label="Open Library, opens in the browser" chevron>
            <Text>Book details and covers from Open Library</Text>
          </Row>
        </View>
        <View style={{ alignItems: 'center', gap: space.xs, paddingTop: space.lg }}>
          <Wordmark />
          <Text variant="caption">For the pages you turn at night.</Text>
        </View>
      </Section>
    </Screen>
  );
}
