require('dotenv').config();
const { MongoClient } = require('mongodb');

async function connectDatabase() {
  const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017', {
    serverSelectionTimeoutMS: 5000
  });
  try {
    await client.connect();
    const db = client.db(process.env.DB_NAME || 'assignment7');
    await db.command({ ping: 1 });
    return { client, db };
  } catch (error) {
    await client.close();
    throw error;
  }
}

module.exports = { connectDatabase };
