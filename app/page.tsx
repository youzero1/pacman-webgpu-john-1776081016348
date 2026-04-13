'use client';

import dynamic from 'next/dynamic';

const PacManGame = dynamic(() => import('../components/PacManGame'), { ssr: false });

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-black">
      <PacManGame />
    </main>
  );
}
