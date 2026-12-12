import { defineConfig } from 'vite';

export default defineConfig(({ command }) => {
  if (command === 'build') return {};

  const socketPath = process.env.YAKUSOKU_API_SOCKET;
  if (!socketPath) throw new Error('Run make dev from the repository root to start Yakusoku.');

  return {
    server: {
      host: '127.0.0.1',
      strictPort: true,
      proxy: { '/api': { target: { host: 'localhost', port: 80, socketPath } } },
    },
  };
});
