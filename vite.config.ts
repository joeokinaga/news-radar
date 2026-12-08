import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base を相対にすると、GitHub Pages のリポジトリ名に依存しない
export default defineConfig({ base: './', plugins: [react()] });
