// The HTML shell for the static web pages. No scripts or trackers are added here.
import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

export default function Html({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="description" content="Marginalia is a private reading stopwatch and tracker for iPhone." />
        <meta name="theme-color" content="#151310" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: 'html,body{background:#151310;color-scheme:dark}' }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
