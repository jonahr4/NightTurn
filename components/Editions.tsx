import { View } from 'react-native';
import type { Edition } from '../lib/catalog';
import { useColors } from '../theme';
import { Cover } from './Cover';
import { Icon } from './Icon';
import { Row } from './layout';
import { Text } from './Text';

export function Editions({ list, picked, onPick }: { list: Edition[]; picked?: string; onPick: (e: Edition) => void }) {
  const c = useColors();
  if (!list.length) return <Text color="dim">No other print editions listed.</Text>;
  return (
    <View>
      {list.map((e) => {
        const name = [e.publisher, e.year].filter(Boolean).join(', ') || e.title;
        const facts = [e.pages ? `${e.pages} pages` : 'pages unknown', e.format, e.isbn].filter(Boolean).join(', ');
        return (
          <Row
            key={e.key}
            onPress={() => onPick(e)}
            label={`${e.key === picked ? 'Selected edition: ' : 'Edition: '}${name}, ${facts}`}
            leading={<Cover book={{ title: e.title || '?', cover: e.coverId ? `ol:${e.coverId}` : '' }} size="m" />}
            trailing={e.key === picked ? <Icon name="check" color={c.accent} /> : null}
          >
            <Text variant="label" color="ink">
              {name}
            </Text>
            <Text variant="caption">{facts}</Text>
          </Row>
        );
      })}
    </View>
  );
}
