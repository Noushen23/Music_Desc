import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Búsqueda de Música - API Integration',
  description: 'Aplicación de búsqueda de música usando API de YouTube',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

