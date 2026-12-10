import { useState } from 'react';
import { Button, Field } from '../components/controls';
import { readWhole } from '../components/forms';
import { Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { setBenchmark } from '../lib/db/write';
import { haptic } from '../lib/haptics';
import { act, useLib } from '../lib/store';
import { benchmarkOf } from '../lib/benchmark';

export default function Benchmark() {
  const mark = benchmarkOf(useLib());
  const close = useClose();
  const { error, attempt } = useAttempt();
  const [year, setYear] = useState(mark ? String(mark.year) : '');
  const [books, setBooks] = useState(mark ? String(mark.books) : '');
  const save = () =>
    attempt(() => {
      act((db) => setBenchmark(db, readWhole(year, 'Year'), readWhole(books, 'Books')));
      haptic.tap();
      close();
    });
  const off = () => {
    act((db) => setBenchmark(db, mark!.year, 0));
    haptic.tap();
    close();
  };
  return (
    <Sheet
      title="Compare with a past year"
      subtitle="Optional. If there is a year you read a lot and want to match, the Books view will measure against it."
      footer={
        <>
          {error ? <Text color="bad">{error}</Text> : null}
          <Button kind="primary" title="Save" onPress={save} />
          {mark ? <Button kind="text" title="Turn the comparison off" onPress={off} /> : null}
        </>
      }
    >
      <Field label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" placeholder="e.g. 2020" />
      <Field label="Books you read that year" value={books} onChangeText={setBooks} keyboardType="number-pad" placeholder="e.g. 50" />
    </Sheet>
  );
}
