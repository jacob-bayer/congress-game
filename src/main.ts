import './styles.css';
import { loadDataset } from './data/load';
import { feedbackSender } from './net/feedback';
import { mountApp } from './ui/app';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app');

try {
  const { dataset, devLabel, politics } = await loadDataset();
  mountApp(root, dataset, { devLabel, politics, sendFeedback: feedbackSender() });
} catch (error) {
  console.error(error);
  root.textContent = 'Sorry, the budget puzzle could not load.';
  if (import.meta.env.DEV) {
    const pre = document.createElement('pre');
    pre.textContent = String(error);
    root.append(pre);
  }
}
