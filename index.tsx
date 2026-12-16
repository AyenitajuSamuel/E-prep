
import React from 'react';
import ReactDOM from 'react-dom/client';
import { getAppConfigIssues } from './appConfig';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Could not find root element to mount to');

const root = ReactDOM.createRoot(rootElement);
const issues = getAppConfigIssues(import.meta.env);

function renderStartupMessage(title: string, content: React.ReactNode) {
  root.render(
    <main role="alert" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#0D1117', color: '#e5e7eb', fontFamily: 'system-ui, sans-serif' }}>
      <section style={{ maxWidth: 560, width: '100%', padding: 32, border: '1px solid #374151', borderRadius: 12, background: '#161B22' }}>
        <h1 style={{ marginTop: 0, color: '#00F5A0' }}>{title}</h1>
        {content}
      </section>
    </main>
  );
}

if (issues.length > 0) {
  console.error('App configuration is incomplete:', issues);
  renderStartupMessage('iWanPass is temporarily unavailable', <p>Please try again later.</p>);
} else {
  import('./App')
    .then(({ default: App }) => root.render(<React.StrictMode><App /></React.StrictMode>))
    .catch((error) => {
      console.error('App failed to start:', error);
      renderStartupMessage('iWanPass is temporarily unavailable', <p>Please refresh the page. If the problem continues, try again later.</p>);
    });
}
