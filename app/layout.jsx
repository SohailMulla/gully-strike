import './globals.css';

export const metadata = {
  title: 'Gully Strike',
  description: 'A browser 3D FPS set in Ulhasnagar. Five weapons, two maps, bots.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#070a0f',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
