import './styles/app.css';
import { mount } from 'svelte';
import App from './App.svelte';

// Keeps the last page and data for when there is no network.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', async () => {
    const base = import.meta.env.BASE_URL;
    try {
      await navigator.serviceWorker.register(`${base}sw.js`);
      const worker = (await navigator.serviceWorker.ready).active;
      const seen = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(location.origin));
      const data = ['days', 'lakes', 'months', 'cantons', ...(__METERED__ ? ['measured'] : []), 'status'].map(n => `${location.origin}${base}data/${n}.json`);
      worker?.postMessage([...new Set([location.origin + location.pathname, ...seen, ...data])]);
    } catch (e) { console.warn('offline copy:', e); }
  });
}

mount(App, { target: document.getElementById('app')! });
