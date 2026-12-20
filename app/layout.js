import './globals.css';
import BottomNav from '../components/BottomNav';

export const metadata = { title: 'NRP Việt Nam' };

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#111c2a',
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body>
        <div className="app">{children}</div>
        <BottomNav />
      </body>
    </html>
  );
}
