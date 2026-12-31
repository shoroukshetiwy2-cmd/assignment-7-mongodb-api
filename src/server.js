const { connectDatabase } = require('./config/database');
const createApp = require('./app');

async function start() {
  try {
    const { client, db } = await connectDatabase();
    const port = Number(process.env.PORT || 3000);
    const server = createApp(db).listen(port, () => {
      console.log(`API listening on http://localhost:${port}`);
    });

    async function shutdown() {
      server.close(async () => {
        await client.close();
        process.exit(0);
      });
    }
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('Unable to start the API:', error.message);
    process.exitCode = 1;
  }
}

start();
