import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { LandingPage } from './components/Landing/LandingPage';
import './styles/tokens.css';
import './styles/global.css';

function isIdeHash(): boolean {
  return window.location.hash === '#ide';
}

function Root() {
  const [showIde, setShowIde] = useState<boolean>(isIdeHash);

  useEffect(() => {
    const onHashChange = () => {
      setShowIde(isIdeHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  const enterIde = () => {
    if (window.location.hash !== '#ide') {
      window.location.hash = '#ide';
    }
    setShowIde(true);
  };

  return showIde ? <App /> : <LandingPage onEnterIde={enterIde} />;
}

const rootEl = document.getElementById('root');
if (rootEl === null) {
  throw new Error('Missing #root element');
}

createRoot(rootEl).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
