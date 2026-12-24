import './styles.css';
import { loadDataset } from './data/load';
import { mountApp } from './ui/app';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app');

try {
  const { dataset, devLabel } = await loadDataset();
  mountApp(root, dataset, { devLabel });
} catch (error) {
  console.error(error);
  root.textContent = 'Sorry, the budget puzzle could not load.';
  if (import.meta.env.DEV) {
    const pre = document.createElement('pre');
    pre.textContent = String(error);
    root.append(pre);
  }
}
