import { createRoot } from 'react-dom/client';
import App from './App';
import { AppProvider } from './lib/store';
import './styles/index.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element missing');

createRoot(container).render(
  <AppProvider>
    <App />
  </AppProvider>,
);
