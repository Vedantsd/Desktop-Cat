import React from 'react';
import { createRoot } from 'react-dom/client';
import { CatOverlay } from './components/CatOverlay';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <CatOverlay />
    </React.StrictMode>
  );
}
