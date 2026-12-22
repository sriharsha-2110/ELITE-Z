import { createApp } from './app';
import { getMissingEnvVars, isAppConfigured } from './utils/config';

const portRaw = Number(process.env.PORT || 3000);
const port = Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 3000;

const app = createApp();
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`[eliteZ] Server listening on port ${port}`);
  if (!isAppConfigured()) {
    console.warn(
      `[eliteZ] Warning: missing environment variables: ${getMissingEnvVars().join(', ')}`
    );
  }
});

function shutdown(signal: string) {
  console.log(`[eliteZ] Received ${signal}, closing server...`);
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
