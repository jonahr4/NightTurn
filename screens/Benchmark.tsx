// The past year to read like again. Pushed from Settings, Reading like the Goals page, and laid out the
// same way: the question as the title, the fields, then the one button.
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field } from '../components/controls';
import { readWhole } from '../components/forms';
import { Screen } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { setBenchmark } from '../lib/db/write';
import { haptic } from '../lib/haptics';
import { act, useLib } from '../lib/store';
import { benchmarkFigures } from '../lib/trends';
import { space } from '../theme';

export default function Benchmark() {
  const mark = benchmarkFigures(useLib());
  const close = useClose();
  const { error, attempt } = useAttempt();
  const [year, setYear] = useState(String(mark.year));
  const [books, setBooks] = useState(mark.books ? String(mark.books) : '');
  const save = () =>
    attempt(() => {
      act((db) => setBenchmark(db, readWhole(year, 'Year'), readWhole(books, 'Books')));
      haptic.tap();
      close();
    });
  return (
    <Screen gap={space.lg} contentContainerStyle={{ paddingTop: space.lg }}>
      <View style={{ gap: space.xs }}>
        <Text variant="title" accessibilityRole="header">
          Which year do you want to read like again?
        </Text>
        <Text variant="caption">Shown on the Progress tab beside this year.</Text>
      </View>
      <Field label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" />
      <Field label="Books you read that year" value={books} onChangeText={setBooks} keyboardType="number-pad" placeholder="Empty for no comparison" />
      {error ? <Text color="bad">{error}</Text> : null}
      <Button kind="primary" title="Save" onPress={save} />
    </Screen>
  );
}
