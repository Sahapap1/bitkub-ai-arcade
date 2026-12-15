import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import '../index.css';

export const metadata = {
  title: 'Pixel Wave Dungeon',
  icons: { icon: '/favicon.svg' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b0a14',
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body>
        <div id="root">{children}</div>
      </body>
    </html>
  );
}
