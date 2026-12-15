'use client';

import dynamic from 'next/dynamic';

// The game is browser-only (Phaser, localStorage, canvas), so it is never rendered on the server.
const ClientApp = dynamic(() => import('../ClientApp.jsx'), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center font-pixel text-amber-300 animate-pulse">LOADING...</div>
  ),
});

export default function Page() {
  return <ClientApp />;
}
