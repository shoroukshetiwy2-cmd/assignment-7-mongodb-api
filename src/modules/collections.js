const { Router } = require('express');
const { asyncRoute, document, requireCollection } = require('../utils/http');

function collectionRoutes(db) {
  const router = Router();

  // 1. Explicit collection creation and schema validation.
  router.post('/books', asyncRoute(async (req, res) => {
    await db.createCollection('books', {
      validator: {
        $jsonSchema: {
          bsonType: 'object',
          required: ['title'],
          properties: {
            title: { bsonType: 'string', minLength: 1, pattern: '\\S' }
          }
        }
      },
      validationLevel: 'strict',
      validationAction: 'error'
    });
    res.status(201).json({ ok: 1 });
  }));

  // 2. Implicit collection creation: insertOne creates authors on first use.
  router.post('/authors', asyncRoute(async (req, res) => {
    const author = document(req.body);
    res.status(201).json(await db.collection('authors').insertOne(author));
  }));

  // 3. Capped collection: exactly 1 MiB (1,048,576 bytes).
  router.post('/logs/capped', asyncRoute(async (req, res) => {
    await db.createCollection('logs', { capped: true, size: 1024 * 1024 });
    res.status(201).json({ ok: 1 });
  }));

  // 4. Ascending index on title.
  router.post('/books/index', asyncRoute(async (req, res) => {
    await requireCollection(db, 'books', 'POST /collection/books');
    const name = await db.collection('books').createIndex({ title: 1 });
    res.type('text/plain').send(name);
  }));

  return router;
}

module.exports = collectionRoutes;
