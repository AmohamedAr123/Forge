import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ensureNeutralinoReady } from './utils/saveStorage';

void ensureNeutralinoReady();

createRoot(document.getElementById('root')!).render(<App />);
