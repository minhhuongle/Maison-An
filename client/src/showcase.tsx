import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Editorial from './pages/Editorial';
import './index.css';

createRoot(document.getElementById('root')!).render(<StrictMode><Editorial /></StrictMode>);

