import { useState } from 'react';
import { View } from 'react-native';
import { parsePage, percentOf } from '../lib/format';
import type { Book } from '../lib/types';
import { space } from '../theme';
import { Field, Segments } from './controls';
import { MenuPicker } from './Menu';
import { Text } from './Text';

export type PageValue = { text: string; unit: 'page' | 'percent' };
export const pageValue = (page: number | null | undefined): PageValue => ({ text: page == null ? '' : String(page), unit: 'page' });

/** A page number that can also be typed as a percent. `page` is the page it means, when the screen reads it its own way. */
export function PageField({ label, value, onChange, total, autoFocus, page: given }: { label: string; value: PageValue; onChange: (v: PageValue) => void; total: number; autoFocus?: boolean; page?: number | null }) {
  const page = given === undefined ? parsePage(value.text, value.unit, total) : given;
  const hint = page === null || !total ? undefined : value.unit === 'percent' ? `Page ${page} of ${total}` : `${percentOf(page, total)}% of ${total} pages`;
  return (
    <Field
      label={label}
      value={value.text}
      onChangeText={(text) => onChange({ ...value, text })}
      keyboardType="decimal-pad"
      autoFocus={autoFocus}
      selectTextOnFocus
      hint={hint ?? ' '}
      trailing={
        total ? (
          <View style={{ width: 112 }}>
            <Segments
              label={`${label} unit`}
              options={[['page', 'Page'], ['percent', '%']]}
              value={value.unit}
              // Convert what is typed, so switching never changes the place.
              onChange={(unit) => onChange({ unit, text: page === null ? value.text : unit === 'percent' ? String(Math.round((page / total) * 1000) / 10) : String(page) })}
            />
          </View>
        ) : undefined
      }
    />
  );
}

export function readPage(v: PageValue, total: number, label: string): number {
  const page = parsePage(v.text, v.unit, total);
  if (page === null) throw new Error(total ? `${label}: enter a page from 0 to ${total}, or a percent.` : `${label}: enter a page number.`);
  return page;
}

export function readWhole(text: string, label: string): number {
  const raw = text.trim();
  if (!raw) return 0;
  if (!/^\d{1,5}$/.test(raw)) throw new Error(`${label} must be a whole number.`);
  return Number(raw);
}

export function BookPicker({ books, value, onChange }: { books: Book[]; value: string; onChange: (id: string) => void }) {
  // The chosen book leads the list.
  const [first] = useState(value);
  const ordered = [...books].sort((a, b) => Number(b.id === first) - Number(a.id === first));
  return <MenuPicker label="Book" options={ordered.map((b) => [b.id, b.title])} value={value} onChange={onChange} />;
}
