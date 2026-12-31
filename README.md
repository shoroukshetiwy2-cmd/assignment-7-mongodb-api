# Assignment 7 — MongoDB REST API and mongosh

All 19 assignment questions are implemented twice: as Express.js routes using the official MongoDB Node.js driver and as MongoDB Shell commands in [mongosh-solutions.txt](mongosh-solutions.txt). The Postman collection and Roman to Integer bonus are also included.

## Setup

Requirements: Node.js 18 or later, npm, and a running MongoDB Community Server (or an authorized MongoDB Atlas connection).

```bash
npm ci
cp .env.example .env
npm start
```

On Windows Command Prompt, use `copy .env.example .env` instead of `cp`.

The default MongoDB URI is `mongodb://127.0.0.1:27017`, the sample database is `assignment7`, and the API runs at `http://localhost:3000`. Set `MONGODB_URI` and `DB_NAME` in `.env` if needed. Do not commit a real database connection string.

There is intentionally no startup seeding: questions 1–3 create the required collections explicitly or implicitly. Run those requests before inserting books or logs.

## API endpoints

| # | Method and path | MongoDB operation |
|---|---|---|
| 1 | POST `/collection/books` | `createCollection` with JSON Schema title validator |
| 2 | POST `/collection/authors` | `insertOne` implicitly creates authors |
| 3 | POST `/collection/logs/capped` | `createCollection` with 1 MiB cap |
| 4 | POST `/collection/books/index` | `createIndex({title: 1})` |
| 5 | POST `/books` | `insertOne` |
| 6 | POST `/books/batch` | `insertMany` (minimum 3 documents) |
| 7 | POST `/logs` | `insertOne`, using BSON ObjectId for book_id |
| 8 | PATCH `/books/Future` | `updateOne` with `$set` (2022) |
| 9 | GET `/books/title?title=Brave%20New%20World` | `findOne` |
| 10 | GET `/books/year?from=1990&to=2010` | `$gte`, `$lte` |
| 11 | GET `/books/genre?genre=Science%20Fiction` | Match genres array |
| 12 | GET `/books/skip-limit` | `sort`, `skip(2)`, `limit(3)` |
| 13 | GET `/books/year-integer` | `$type` int or long |
| 14 | GET `/books/exclude-genres` | `$nin` |
| 15 | DELETE `/books/before-year?year=2000` | `deleteMany` with `$lt` |
| 16 | GET `/books/aggregate1` | `$match`, `$sort` |
| 17 | GET `/books/aggregate2` | `$match`, `$project` |
| 18 | GET `/books/aggregate3` | `$unwind`, `$project` |
| 19 | GET `/books/aggregate4` | `$lookup` logs to books |

### Example request bodies

POST `/collection/authors`:

```json
{"name":"Author1","nationality":"British"}
```

POST `/books`:

```json
{"title":"Book1","author":"Ali","year":1937,"genres":["Fantasy","Adventure"]}
```

POST `/books/batch` (a JSON array of three or more books):

```json
[
  {"title":"Future","author":"George Orwell","year":2020,"genres":["Science Fiction"]},
  {"title":"To Kill a Mockingbird","author":"Harper Lee","year":1960,"genres":["Classic","Fiction"]},
  {"title":"Brave New World","author":"Aldous Huxley","year":2006,"genres":["Dystopian","Science Fiction"]}
]
```

The title and year values are illustrative values supplied by the assignment, not a bibliographic dataset.

POST `/logs` (replace the ID with a real inserted book ID):

```json
{"book_id":"64b5c2d8a123456ef8901","action":"borrowed"}
```

The log route converts the string ID to an ObjectId so the aggregation join works correctly.

## Postman

Import [Assignment-7.postman_collection.json](postman/Assignment-7.postman_collection.json) into Postman. It contains all 19 named requests and tests, and captures an inserted book ID for the log and lookup.

Run the collection in order on a fresh demonstration database. Question 15 deletes books older than 2000, so use only a disposable database. The handout labels this operation both DELETE and GET; this project uses DELETE to avoid destructive GET requests.

## MongoDB Shell

Start mongosh and paste each numbered command from [mongosh-solutions.txt](mongosh-solutions.txt), or execute all commands with:

```bash
mongosh "mongodb://127.0.0.1:27017" --file mongosh-solutions.txt
```

The shell file uses a separate database, `assignment7_shell`, so it does not mutate the API sample database. Run it on a fresh demo database. Question 15 deletes demo records before the aggregation questions.

## Tests

With MongoDB running locally, execute:

```bash
npm test
```

The tests use a randomly named temporary database and clean up only that test database. If your MongoDB server is running at a different address, set the `MONGODB_URI` environment variable before executing the tests.

## Folder structure

- `src/config/database.js` — native MongoDB connection
- `src/modules/collections.js`, `books.js`, `logs.js` — grouped route handlers
- `src/utils/http.js` — shared input checks and error handling
- `src/app.js`, `src/server.js` — Express app and startup
- `postman/` — importable collection
- `test/` — integration and bonus tests
- `mongosh-solutions.txt` — separate shell solution, numbered 1–19
- `bonus.js` — Roman to Integer, O(n) time and O(1) auxiliary space

This is an educational local API. It deliberately exposes collection management and deletion routes to match the assignment; do not deploy it to the public internet without authentication and appropriate database permissions.
