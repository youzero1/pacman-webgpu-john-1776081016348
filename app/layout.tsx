import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pac-Man WebGPU',
  description: 'A Pac-Man game built with Canvas and WebGPU',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
