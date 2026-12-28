import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { listenForInstall, registerServiceWorker } from './features/install/install';
import '@fontsource-variable/inter';
import './index.css';
import { startTheme } from './lib/theme';

startTheme();
listenForInstall();
registerServiceWorker();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
