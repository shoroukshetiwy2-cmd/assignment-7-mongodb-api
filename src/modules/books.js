const { Router } = require('express');
const { HttpError, asyncRoute, nonEmptyString, integer, document, requireCollection } = require('../utils/http');

function bookRoutes(db) {
  const router = Router();
  const books = db.collection('books');

  // 5. Insert one book; MongoDB enforces the title validator.
  router.post('/', asyncRoute(async (req, res) => {
    await requireCollection(db, 'books', 'POST /collection/books');
    res.status(201).json(await books.insertOne(document(req.body)));
  }));

  // 6. Insert at least three books. Accept the handout's JSON array or { books: [...] }.
  router.post('/batch', asyncRoute(async (req, res) => {
    const rows = Array.isArray(req.body) ? req.body : req.body.books;
    if (!Array.isArray(rows) || rows.length < 3) {
      throw new HttpError(400, 'At least three books are required.');
    }
    rows.forEach(document);
    await requireCollection(db, 'books', 'POST /collection/books');
    const { acknowledged, insertedIds } = await books.insertMany(rows);
    res.status(201).json({ acknowledged, insertedIds });
  }));

  // 8. Set the year of the book titled Future to 2022.
  router.patch('/Future', asyncRoute(async (req, res) => {
    const { acknowledged, matchedCount, modifiedCount } = await books.updateOne(
      { title: 'Future' }, { $set: { year: 2022 } }
    );
    res.json({ acknowledged, matchedCount, modifiedCount });
  }));

  // 9. Find one book by an exact title.
  router.get('/title', asyncRoute(async (req, res) => {
    const title = nonEmptyString(req.query.title, 'title');
    const book = await books.findOne({ title });
    if (!book) throw new HttpError(404, 'Book not found.');
    res.json(book);
  }));

  // 10. Inclusive year interval.
  router.get('/year', asyncRoute(async (req, res) => {
    const from = integer(req.query.from, 'from');
    const to = integer(req.query.to, 'to');
    if (from > to) throw new HttpError(400, 'from must not exceed to.');
    res.json(await books.find({ year: { $gte: from, $lte: to } }, { projection: { _id: 0 } }).toArray());
  }));

  // 11. Find books whose genres array contains a particular genre.
  router.get('/genre', asyncRoute(async (req, res) => {
    const genre = nonEmptyString(req.query.genre, 'genre');
    res.json(await books.find({ genres: genre }, { projection: { _id: 0 } }).toArray());
  }));

  // 12. Sort before skipping and limiting.
  router.get('/skip-limit', asyncRoute(async (req, res) => {
    res.json(await books.find({}).sort({ year: -1, _id: 1 }).skip(2).limit(3).toArray());
  }));

  // 13. Match BSON 32-bit or 64-bit integer values, excluding strings and doubles.
  router.get('/year-integer', asyncRoute(async (req, res) => {
    res.json(await books.find({ year: { $type: ['int', 'long'] } }).toArray());
  }));

  // 14. Exclude both prohibited genres.
  router.get('/exclude-genres', asyncRoute(async (req, res) => {
    res.json(await books.find({ genres: { $nin: ['Horror', 'Science Fiction'] } }).toArray());
  }));

  // 15. DELETE is the appropriate HTTP method for the destructive operation.
  router.delete('/before-year', asyncRoute(async (req, res) => {
    const year = integer(req.query.year, 'year');
    res.json(await books.deleteMany({ year: { $lt: year } }));
  }));

  // 16. Aggregation: filter and sort, newest first.
  router.get('/aggregate1', asyncRoute(async (req, res) => {
    res.json(await books.aggregate([
      { $match: { year: { $gt: 2000 } } },
      { $sort: { year: -1, _id: 1 } },
      { $project: { _id: 0 } }
    ]).toArray());
  }));

  // 17. Aggregation: filter and project only the requested fields.
  router.get('/aggregate2', asyncRoute(async (req, res) => {
    res.json(await books.aggregate([
      { $match: { year: { $gt: 2000 } } },
      { $project: { _id: 0, title: 1, author: 1, year: 1 } }
    ]).toArray());
  }));

  // 18. Aggregation: one output document per genre.
  router.get('/aggregate3', asyncRoute(async (req, res) => {
    res.json(await books.aggregate([
      { $unwind: '$genres' },
      { $project: { _id: 0, title: 1, genres: 1 } }
    ]).toArray());
  }));

  // 19. Start from logs so the response has action and book_details, as in the handout.
  router.get('/aggregate4', asyncRoute(async (req, res) => {
    res.json(await db.collection('logs').aggregate([
      { $lookup: {
        from: 'books',
        localField: 'book_id',
        foreignField: '_id',
        as: 'book_details'
      } },
      { $project: {
        _id: 0,
        action: 1,
        'book_details.title': 1,
        'book_details.author': 1,
        'book_details.year': 1
      } }
    ]).toArray());
  }));

  return router;
}

module.exports = bookRoutes;
