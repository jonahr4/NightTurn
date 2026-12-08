import { useState } from 'react';
import { Button, Field } from '../components/controls';
import { readWhole } from '../components/forms';
import { Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { dayOf } from '../lib/dates';
import { setGoals } from '../lib/db/write';
import { haptic } from '../lib/haptics';
import { act, useLib } from '../lib/store';

export default function Goals() {
  const goals = useLib().settings.goals;
  const close = useClose();
  const { error, attempt } = useAttempt();
  const [books, setBooks] = useState(goals.books_year ? String(goals.books_year) : '');
  const [pages, setPages] = useState(goals.pages_day ? String(goals.pages_day) : '');
  const save = () =>
    attempt(() => {
      act((db) => setGoals(db, readWhole(books, 'Books'), readWhole(pages, 'Pages')));
      haptic.tap();
      close();
    });
  return (
    <Sheet
      title="Goals"
      subtitle="Leave a box empty for no goal."
      footer={
        <>
          {error ? <Text color="bad">{error}</Text> : null}
          <Button kind="primary" title="Save goals" onPress={save} />
        </>
      }
    >
      <Field label={`Books to finish in ${dayOf().slice(0, 4)}`} value={books} onChangeText={setBooks} keyboardType="number-pad" placeholder="e.g. 12" />
      <Field label="Pages a night" value={pages} onChangeText={setPages} keyboardType="number-pad" placeholder="e.g. 20" />
    </Sheet>
  );
}
