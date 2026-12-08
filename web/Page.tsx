// The frame every public page shares. It draws on the tokens only, so none of the
// app (or its database) ends up in the website.
import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, Text, View, type TextStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { M_PATH, STAR_PATH } from '../lib/mark';
import { palettes, serif, space } from '../theme/tokens';

export const c = palettes.night;
const link: TextStyle = { color: c.accent, fontSize: 16, lineHeight: 24, textDecorationLine: 'underline' };

export function Logo({ size }: { size: number }) {
  return (
    <Svg width={size * (853 / 560)} height={size} viewBox="125 175 853 560" aria-hidden>
      <Path d={M_PATH} fill={c.ink} />
      <Path d={STAR_PATH} fill={c.accent} />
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
          <Link href="/" aria-label="Marginalia home">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Logo size={20} />
              <Text style={{ color: c.ink, fontFamily: serif, fontSize: 18 }}>Marginalia</Text>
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
