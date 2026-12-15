'use client';

import App from './App.jsx';
import { PlayerProvider } from './state/PlayerContext.jsx';

export default function ClientApp() {
  return (
    <PlayerProvider>
      <App />
    </PlayerProvider>
  );
}
