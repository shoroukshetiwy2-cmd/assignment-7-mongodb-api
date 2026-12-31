const { test } = require('node:test');
const assert = require('node:assert/strict');
const { MongoClient, Double, Long } = require('mongodb');
const { randomUUID } = require('node:crypto');
const createApp = require('../src/app');
const romanToInt = require('../bonus');

test('Roman to Integer bonus examples and subtractive pairs', () => {
  for (const [roman, integer] of [
    ['III', 3], ['LVIII', 58], ['MCMXCIV', 1994], ['IV', 4], ['IX', 9],
    ['XL', 40], ['XC', 90], ['CD', 400], ['CM', 900], ['MMMCMXCIX', 3999]
  ]) assert.equal(romanToInt(roman), integer);
});

test('All 19 Express/MongoDB assignment endpoints', async t => {
  const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017', {
    serverSelectionTimeoutMS: 5000
  });
  // A unique database prevents tests from touching any real assignment data.
  const dbName = 'assignment7_test_' + randomUUID().replace(/-/g, '');
  let db, server, base;
  let futureId;
  try {
    await client.connect();
    db = client.db(dbName);
    await new Promise(resolve => { server = createApp(db).listen(0, '127.0.0.1', resolve); });
    base = `http://127.0.0.1:${server.address().port}`;

    async function request(method, path, body) {
      const response = await fetch(base + path, {
        method,
        ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      });
      const text = await response.text();
      let data;
      try { data = JSON.parse(text); } catch { data = text; }
      return { status: response.status, data };
    }

    await t.test('1. Explicit validated books collection', async () => {
      assert.deepEqual(await request('POST', '/collection/books'), { status: 201, data: { ok: 1 } });
      for (const invalid of [{ author: 'No title' }, { title: '' }, { title: '  ' }, { title: 123 }]) {
        assert.equal((await request('POST', '/books', invalid)).status, 400);
      }
      await assert.rejects(db.collection('books').insertOne({ title: '' }), { code: 121 });
    });
    await t.test('2. Implicit authors collection', async () => {
      assert.equal(await db.listCollections({ name: 'authors' }).hasNext(), false);
      const response = await request('POST', '/collection/authors', { name: 'Author1', nationality: 'British' });
      assert.equal(response.status, 201);
      assert.equal(await db.collection('authors').countDocuments(), 1);
    });
    await t.test('3. Capped 1 MB logs collection', async () => {
      assert.equal((await request('POST', '/collection/logs/capped')).status, 201);
      const info = await db.listCollections({ name: 'logs' }).next();
      assert.equal(info.options.capped, true);
      assert.equal(info.options.size, 1048576);
    });
    await t.test('4. Title index', async () => {
      assert.equal((await request('POST', '/collection/books/index')).data, 'title_1');
      assert.ok((await db.collection('books').indexes()).some(i => i.name === 'title_1' && i.key.title === 1));
    });
    await t.test('5. Insert one book', async () => {
      const r = await request('POST', '/books', { title: 'Book1', author: 'Ali', year: 1937, genres: ['Fantasy', 'Adventure'] });
      assert.equal(r.status, 201);
      assert.ok(r.data.insertedId);
    });
    await t.test('6. Insert batch of at least three', async () => {
      assert.equal((await request('POST', '/books/batch', [{ title: 'Too few' }])).status, 400);
      const r = await request('POST', '/books/batch', [
        { title: 'Future', author: 'George Orwell', year: 2020, genres: ['Science Fiction'] },
        { title: 'To Kill a Mockingbird', author: 'Harper Lee', year: 1960, genres: ['Classic', 'Fiction'] },
        { title: 'Brave New World', author: 'Aldous Huxley', year: 2006, genres: ['Dystopian', 'Science Fiction'] },
        { title: 'Ocean Notes', author: 'Demo Author', year: 1998, genres: ['Adventure'] }
      ]);
      assert.equal(r.status, 201);
      assert.equal(Object.keys(r.data.insertedIds).length, 4);
      futureId = r.data.insertedIds['0'];
    });
    await t.test('7. Insert log with ObjectId', async () => {
      assert.equal((await request('POST', '/logs', { book_id: 'bad', action: 'borrowed' })).status, 400);
      const r = await request('POST', '/logs', { book_id: futureId, action: 'borrowed' });
      assert.equal(r.status, 201);
      assert.equal((await db.collection('logs').findOne({})).book_id.toHexString(), futureId);
    });
    await t.test('8. Update Future to year 2022', async () => {
      const r = await request('PATCH', '/books/Future');
      assert.deepEqual(r.data, { acknowledged: true, matchedCount: 1, modifiedCount: 1 });
    });
    await t.test('9. Find exact title', async () => {
      const r = await request('GET', '/books/title?title=Brave%20New%20World');
      assert.equal(r.data.title, 'Brave New World');
      assert.equal((await request('GET', '/books/title?title=Missing')).status, 404);
    });
    await t.test('10. Inclusive year range', async () => {
      const r = await request('GET', '/books/year?from=1990&to=2010');
      assert.deepEqual(r.data.map(book => book.title).sort(), ['Brave New World', 'Ocean Notes']);
      assert.equal((await request('GET', '/books/year?from=2010&to=1990')).status, 400);
    });
    await t.test('11. Match genre array', async () => {
      const r = await request('GET', '/books/genre?genre=Science%20Fiction');
      assert.deepEqual(r.data.map(book => book.title).sort(), ['Brave New World', 'Future']);
    });
    await t.test('12. Sort, skip two, limit to three', async () => {
      const r = await request('GET', '/books/skip-limit');
      assert.deepEqual(r.data.map(book => book.year), [1998, 1960, 1937]);
    });
    await t.test('13. Match integer BSON types, not double or string', async () => {
      const collection = db.collection('books');
      const misc = await collection.insertMany([
        { title: 'Double year', year: new Double(2001.5) },
        { title: 'String year', year: '2001' },
        { title: 'Long year', year: Long.fromNumber(2003) }
      ]);
      const r = await request('GET', '/books/year-integer');
      const titles = r.data.map(book => book.title);
      assert.ok(titles.includes('Future') && titles.includes('Long year'));
      assert.ok(!titles.includes('Double year') && !titles.includes('String year'));
      await collection.deleteMany({ _id: { $in: Object.values(misc.insertedIds) } });
    });
    await t.test('14. Exclude Horror and Science Fiction', async () => {
      const r = await request('GET', '/books/exclude-genres');
      assert.deepEqual(r.data.map(book => book.title).sort(), ['Book1', 'Ocean Notes', 'To Kill a Mockingbird']);
    });
    await t.test('15. Delete books strictly before 2000', async () => {
      assert.equal((await request('GET', '/books/before-year?year=2000')).status, 404);
      const r = await request('DELETE', '/books/before-year?year=2000');
      assert.equal(r.data.deletedCount, 3);
      assert.equal(await db.collection('books').countDocuments(), 2);
    });
    await t.test('16. Aggregation filter and sort', async () => {
      const r = await request('GET', '/books/aggregate1');
      assert.deepEqual(r.data.map(book => book.year), [2022, 2006]);
    });
    await t.test('17. Aggregation projection', async () => {
      const r = await request('GET', '/books/aggregate2');
      for (const book of r.data) assert.deepEqual(Object.keys(book).sort(), ['author', 'title', 'year']);
    });
    await t.test('18. Unwind genres', async () => {
      const r = await request('GET', '/books/aggregate3');
      assert.equal(r.data.length, 3);
      assert.ok(r.data.every(book => typeof book.genres === 'string'));
    });
    await t.test('19. Lookup logs with matching book details', async () => {
      const r = await request('GET', '/books/aggregate4');
      assert.deepEqual(r.data, [{
        action: 'borrowed',
        book_details: [{ title: 'Future', author: 'George Orwell', year: 2022 }]
      }]);
    });
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (db) await db.dropDatabase();
    await client.close();
  }
});
