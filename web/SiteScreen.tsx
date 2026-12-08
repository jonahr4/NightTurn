// Stands in for every app screen in the website build (see metro.config.js).
import { usePathname } from 'expo-router';
import Landing from './Landing';
import { A, H1, P, Page } from './Page';

export default function SiteScreen() {
  const path = usePathname();
  if (path === '/') return <Landing />;
  return (
    <Page title="Marginalia for iPhone">
      <H1>That part lives in the iPhone app.</H1>
      <P>Your library is kept on your phone, so there is nothing to show here.</P>
      <P>
        <A href="/">Back to the start</A>
      </P>
    </Page>
  );
}
