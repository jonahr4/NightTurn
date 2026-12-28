import { openBrowserAsync } from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Row, Screen, Section } from '../components/layout';
import { ReviewAsks } from '../components/ReviewAsks';
import { Wordmark } from '../components/Mark';
import { Text } from '../components/Text';
import { backupStatus } from '../lib/backup';
import { dayOf } from '../lib/dates';
import { SITE_URL } from '../lib/site';
import { openOverlaps } from '../lib/sync/overlaps';
import { syncView } from '../lib/syncStatus';
import { useLib, useStore } from '../lib/store';
import { benchmarkOf } from '../lib/trends';
import { DEFAULT_LAP_PERCENT } from '../lib/types';
import { badgeBoard } from '../lib/badges';
import { space } from '../theme';
import { appearanceLine } from './SettingsAppearance';

export default function Settings() {
  const lib = useLib();
  const router = useRouter();
  const cloud = useStore((s) => s.cloud);
  const build = useStore((s) => s.build);
  const sync = useStore((s) => s.sync);
  const syncedAt = useStore((s) => s.syncedAt);
  const mark = benchmarkOf(lib);
  const backup = backupStatus(lib.sessions, lib.settings.backup, dayOf());
  const readingLine = `${lib.settings.lap_unit === 'percent' ? `${lib.settings.lap_percent ?? DEFAULT_LAP_PERCENT}%` : `${lib.settings.lap_pages} pages`} a lap${mark.books ? '' : ', no benchmark'}`;
  const twice = openOverlaps(lib.sessions, lib.settings.overlaps_ok).length;
  // A build that should have iCloud but doesn't says so here, not only one page down.
  const brokenBuild = build === 'noModule' || build === 'noContainer';
  const dataLine = twice ? 'Same pages logged twice' : cloud || brokenBuild ? syncView({ cloud, build, report: sync, syncedAt }).title : backup.remind ? 'Backup due' : 'Export and import';
  const board = badgeBoard(lib, dayOf());
  const badgeLine = board.earned ? `${board.earned} of ${board.total} earned` : `${board.total} to find`;

  return (
    <Screen>
      <View>
        <Row onPress={() => router.push('/settings-reading')} label="Reading" chevron>
          <Text>Reading</Text>
          <Text variant="caption">{readingLine}</Text>
        </Row>
        <Row onPress={() => router.push('/badges')} label={`Badges, ${badgeLine}`} chevron>
          <Text>Badges</Text>
          <Text variant="caption">{badgeLine}</Text>
        </Row>
        <Row onPress={() => router.push('/settings-data')} label="Your data" chevron>
          <Text>Your data</Text>
          <Text variant="caption" color={twice ? 'accent' : brokenBuild ? 'bad' : backup.remind && !cloud ? 'accent' : 'dim'}>
            {dataLine}
          </Text>
        </Row>
        {/* Appearance is set once and rarely changed, so it sits below the rows used week to week. */}
        <Row onPress={() => router.push('/settings-appearance')} label="Appearance" chevron>
          <Text>Appearance</Text>
          <Text variant="caption">{appearanceLine(lib.settings)}</Text>
        </Row>
      </View>

      <ReviewAsks />

      <Section
        title="About"
        note={
          cloud
            ? 'No account, no server, no analytics. Your library goes only to your own private iCloud, which no one else can read, and book lookups go to Open Library, Google Books and Apple Books.'
            : 'No account, no server, no analytics. The only thing sent from this device is book lookups to Open Library, Google Books and Apple Books.'
        }
      >
        <View>
          <Row onPress={() => openBrowserAsync(`${SITE_URL}/privacy`)} label="Privacy policy, opens in the browser" chevron>
            <Text>Privacy policy</Text>
          </Row>
          <Row onPress={() => openBrowserAsync(`${SITE_URL}/support`)} label="Support, opens in the browser" chevron>
            <Text>Support</Text>
          </Row>
          <Row onPress={() => openBrowserAsync('https://openlibrary.org')} label="Open Library, opens in the browser" chevron>
            <Text>Book details and covers from Open Library, Google Books and Apple Books</Text>
          </Row>
          <Row onPress={() => router.push('/welcome')} label="Redo Onboarding" chevron>
            <Text>Redo Onboarding</Text>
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
