import { useState } from 'react';
import { Button, Field } from '../components/controls';
import { readWhole } from '../components/forms';
import { Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { setBenchmark } from '../lib/db/write';
import { haptic } from '../lib/haptics';
import { act, useLib } from '../lib/store';
import { benchmarkFigures } from '../lib/trends';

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
    <Sheet
      title="Your benchmark"
      subtitle="The year you want to read like again."
      footer={
        <>
          {error ? <Text color="bad">{error}</Text> : null}
          <Button kind="primary" title="Save" onPress={save} />
        </>
      }
    >
      <Field label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" />
      <Field label="Books you read that year" value={books} onChangeText={setBooks} keyboardType="number-pad" placeholder="Empty for no comparison" />
    </Sheet>
  );
}
