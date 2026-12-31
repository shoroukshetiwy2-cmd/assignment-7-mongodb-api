const express = require('express');
const collectionRoutes = require('./modules/collections');
const bookRoutes = require('./modules/books');
const logRoutes = require('./modules/logs');
const { errorHandler } = require('./utils/http');

function createApp(db) {
  const app = express();
  app.use(express.json());
  app.get('/', (req, res) => res.json({ message: 'Assignment 7 MongoDB API is running.' }));
  app.use('/collection', collectionRoutes(db));
  app.use('/books', bookRoutes(db));
  app.use('/logs', logRoutes(db));
  app.use((req, res) => res.status(404).json({ message: 'Route not found.' }));
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
