import React from 'react';
import { IconoirProvider } from 'iconoir-react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ToastProvider } from './components/Toaster';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow-condensed/500.css';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* One icon size and stroke everywhere; icons take the colour of their text. */}
    <IconoirProvider iconProps={{ width: 16, height: 16, strokeWidth: 1.6, 'aria-hidden': true }}>
      <ToastProvider>
        <App />
      </ToastProvider>
    </IconoirProvider>
  </React.StrictMode>,
);
