import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/600.css';
import './index.css';
import App from './App.jsx';
import { PlayerProvider } from './state/PlayerContext.jsx';
import { WalletProvider } from './state/WalletContext.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PlayerProvider>
      <WalletProvider>
        <App />
      </WalletProvider>
    </PlayerProvider>
  </StrictMode>,
);
