// The frame every public page shares. It draws on the tokens only, so none of the
// app (or its database) ends up in the website.
import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, Text, View, type TextStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { BOOK_OUTLINE_PATHS, MOON_BOX, MOON_PATH, PAGE_PATHS } from '../lib/mark';
import { palettes, serif, space } from '../theme/tokens';

export const c = palettes.night;
const link: TextStyle = { color: c.accent, fontSize: 16, lineHeight: 24, textDecorationLine: 'underline' };

/** The mark from the app icon. `tile` draws the whole icon (dark rounded square) instead of the mark alone. */
export function Logo({ size, tile }: { size: number; tile?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox={tile ? '0 0 1024 1024' : MOON_BOX} aria-hidden>
      {tile ? <Rect x={4} y={4} width={1016} height={1016} rx={226} fill={c.bg} stroke={c.line} strokeWidth={8} /> : null}
      <Path d={MOON_PATH} fill={c.accent} />
      {BOOK_OUTLINE_PATHS.map((d) => (
        <Path key={d} d={d} fill={c.bg} />
      ))}
      {PAGE_PATHS.map((d) => (
        <Path key={d} d={d} fill={c.ink} />
      ))}
    </Svg>
  );
}

export const H1 = ({ children }: { children: ReactNode }) => (
  <Text role="heading" aria-level={1} style={{ color: c.ink, fontFamily: serif, fontSize: 38, lineHeight: 46, fontWeight: '500' }}>
    {children}
  </Text>
);
export const H2 = ({ children }: { children: ReactNode }) => (
  <Text role="heading" aria-level={2} style={{ color: c.ink, fontFamily: serif, fontSize: 22, lineHeight: 30, fontWeight: '500', marginTop: space.xl }}>
    {children}
  </Text>
);
export const P = ({ children, dim }: { children: ReactNode; dim?: boolean }) => <Text style={{ color: dim ? c.dim : c.ink, fontSize: 17, lineHeight: 27 }}>{children}</Text>;
export const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href as never} style={link}>
    {children}
  </Link>
);

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ flexGrow: 1 }}>
      {/* React moves this into the document head. These pages only ever render on the web. */}
      <title>{title}</title>
      <View style={{ width: '100%', maxWidth: 660, alignSelf: 'center', padding: space.xl, gap: space.lg, flexGrow: 1 }}>
        <View role="navigation" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: space.lg, paddingBottom: space.xl }}>
          <Link href="/" aria-label="NightTurn home">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Logo size={26} />
              <Text style={{ color: c.ink, fontFamily: serif, fontSize: 18 }}>NightTurn</Text>
            </View>
          </Link>
          <View style={{ flexDirection: 'row', gap: space.xl }}>
            <A href="/privacy">Privacy</A>
            <A href="/support">Support</A>
          </View>
        </View>
        {children}
      </View>
    </ScrollView>
  );
}
