import { createApp } from './app.js';
import { config } from './config/index.js';
import { store } from './store/index.js';

createApp().listen(config.port, () => {
  console.log(`[api] http://localhost:${config.port} (store: ${store.kind})`);
});
