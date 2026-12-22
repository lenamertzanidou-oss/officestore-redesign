import 'dotenv/config';
import { createApp } from './app';
import { readConfig } from './config';

async function bootstrap() {
  const config = readConfig();
  const app = await createApp(config);
  await app.listen(config.port, config.host);
}

bootstrap().catch(error => {
  console.error('API startup failed:', error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
});
