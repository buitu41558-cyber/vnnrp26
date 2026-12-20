export const metadata = { title: 'NRP Việt Nam' };

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body style={{ fontFamily: 'sans-serif', padding: 24 }}>{children}</body>
    </html>
  );
}
