# Interactive Fiction

Web Programming 2 university project.

Interactive Fiction is a full-stack application for creating and playing
branching choose-your-own-adventure stories.

The application has two main parts:

- Editor: create stories, scenes and choices, and connect scenes.
- Player: explore published stories by choosing between available options.

A story is represented as a directed graph. Scenes are vertices and
choices are directed edges.

## Requirements

- Node.js 22.x
- npm
- SQLite (provided through better-sqlite3)
- Git

## Install and run

Clone the repository:

    git clone [REPOSITORY_URL]
    cd interactive-fiction

Install dependencies:

    npm install

Generate the Prisma client, apply migrations and seed the database:

    npm run setup

Start the application:

    npm start

Open:

    http://localhost:3000

The default database is:

    prisma/dev.db

The database can be changed by setting DATABASE_URL before starting
the application.

For development:

    npm run dev

## Scripts

| Command | Description |
|---|---|
| npm install | Install dependencies |
| npm run setup | Generate Prisma client, migrate and seed |
| npm start | Start the application |
| npm run dev | Start with Node watch mode |
| npm test | Run Node.js tests |
| npm run seed | Seed example stories |
| npm run seed:reset | Delete data and reseed |

## Project structure

    prisma/
      schema.prisma
      migrations/
      seed.js

    src/
      config.js
      db.js
      app.js
      server.js
      errors.js
      validation.js
      graph.js
      rules/
      routes/
      middleware/

    public/
      index.html
      css/
      js/
        main.js
        api.js
        ui.js
        views/

    tests/
      helpers.js
      graph.test.js
      errors.test.js
      api.test.js

    docs/
      DEFENCE_NOTES.md
      DEMO_SCRIPT.md

## WHO DID WHAT

| Partner | Name | Responsibilities | Main rule |
|---|---|---|---|
| Partner A | [NAME] | Story, Scene, graph, publication, story and scene editor | RULE 3 |
| Partner B | [NAME] | Choice, Playthrough, legal moves, choice editor and player | RULE 1 and RULE 2 |

Shared files:

- Prisma schema and migrations
- Database configuration
- Express application
- Validation and error handling
- API client and UI helpers
- Documentation

Both partners must understand the complete application, including
the other partner's implementation.

## LEVEL REACHED

Only mark a level complete after checking the implementation and
running the required demonstration.

### Level 10

- [x] Repository structure and setup instructions: README.md
- [ ] Clean-clone install and setup verified: [VERIFY BEFORE HAND-IN]
- [x] Story, Scene and Choice schema: prisma/schema.prisma
- [ ] Committed migration verified against generated Prisma migration: [VERIFY BEFORE HAND-IN]
- [x] GET /api/stories: src/routes/stories.js
- [x] Story listing from the API: public/js/views/storyList.js
- [x] Story creation from the browser: storyList.js and stories.js

### Level 13

- [x] Story CRUD: src/routes/stories.js
- [x] Scene CRUD: src/routes/scenes.js
- [x] Choice creation, update and deletion: src/routes/choices.js
- [x] HTTP status handling: src/routes/ and src/errors.js
- [x] Empty 204 responses: DELETE routes and public/js/api.js
- [x] Server-side validation: src/validation.js
- [x] Validation errors displayed in the editor: public/js/ui.js and views
- [x] Route and query parameters parsed as strings: src/validation.js
- [x] Loading, success and error states: public/js/ui.js
- [x] Response.ok checked: public/js/api.js
- [x] Final 404 followed by error middleware: src/app.js
- [x] Player can follow a story to an ending: public/js/views/player.js

### Level 16

- [x] Playthrough stored in SQLite: src/routes/plays.js
- [x] Illegal move returns 409: src/rules/legalMove.js
- [x] Illegal move does not update currentSceneId: legalMove.js
- [x] Cross-story choices rejected with 400: src/rules/sameStory.js
- [x] Deleting a target scene removes related choices: prisma/schema.prisma
- [x] Central Prisma error mapping: src/errors.js
- [x] Unit tests: tests/graph.test.js and tests/errors.test.js
- [x] Integration tests: tests/api.test.js
- [ ] npm test passes on a clean installation: [VERIFY BEFORE HAND-IN]
- [x] No identity-like game state is trusted from query parameters: src/rules/legalMove.js

### Level 18

- [x] Graph publication validation: src/graph.js
- [x] Structured publication refusal: src/rules/publishable.js
- [x] Tests for illegal moves and cross-story choices: tests/api.test.js
- [x] Tests for refused publication: tests/api.test.js
- [x] Pagination with maximum 50: src/validation.js
- [x] Named Prisma relationships documented below
- [x] HTTP 409 versus 400 documented below
- [x] Referential deletion policies documented below
- [ ] Readable commit history with both authors: [VERIFY BEFORE HAND-IN]

## DECISIONS

### 1. Start scene

We use Story.startSceneId instead of an isStart boolean on Scene.

This means that a story can reference at most one start scene.

The cost is a second Story-to-Scene relationship, a circular reference
and the need for explicitly named Prisma relationships.

The start scene can be null while a story is being created.

### 2. Named relationships

Choice references Scene twice:

- from: the source scene
- to: the destination scene

Prisma needs to distinguish these two relationships.

We use ChoiceFrom and ChoiceTo.

Story also references Scene twice through StoryScenes and StoryStart.

Playthrough uses PlayStory and PlayScene to distinguish its two
relationships.

Without explicit names, Prisma cannot reliably infer which relation
an association represents when the same models are connected multiple
times.

### 3. Why an illegal move is HTTP 409

A player may send a valid integer choice ID that does not leave the
current scene.

The JSON is valid, but the requested action conflicts with the
current state of the playthrough.

Therefore, the API returns 409 Conflict rather than 400 Bad Request.

The server reads currentSceneId from the database and checks the
choice's fromSceneId before updating the playthrough.

### 4. Referential integrity and deletion

| Relationship | On delete | Reason |
|---|---|---|
| Scene -> Story | Cascade | A scene has no meaning without its story |
| Choice -> source Scene | Cascade | Deleting a source removes its outgoing choices |
| Choice -> target Scene | Cascade | Deleting a target removes incoming choices |
| Story -> start Scene | SetNull | Deleting the start scene must not delete its story |
| Playthrough -> Story | Cascade | A playthrough belongs to its story |
| Playthrough -> current Scene | Cascade | A playthrough cannot continue without its current scene |

Deleting a destination scene deliberately removes choices that point
to it rather than leaving dangling edges.

The editor warns the author about the number of incoming choices.

Publication validation catches any newly created dead ends or
unreachable scenes.

### 5. Auto-unpublish

Structural changes invalidate publication.

The following operations automatically set published to false:

- Creating or deleting a scene
- Changing whether a scene is an ending
- Creating, changing or deleting a choice
- Changing the start scene

These operations update the publication status inside the same
database transaction.

Changing story titles, summaries or scene text does not unpublish
the story.

### 6. Publishing and playing

A story must be published before a playthrough can begin.

Publication checks:

- A valid start scene exists.
- Every scene is reachable from the start.
- Every non-ending scene has at least one outgoing choice.

The player cannot send arbitrary scene IDs.

### 7. Pagination

The default page size is 10.

The maximum page size is 50 to prevent unnecessarily large responses.

The API returns the effective page size to the client.

### 8. Frontend navigation

We use a hash router because the project does not require a frontend
framework or server-side routing configuration.

The main router handles the four supported screens.

### 9. DOM security

We use createElement and textContent rather than innerHTML.

This prevents story titles, scene bodies and choice text from being
interpreted as executable HTML.

## API

All endpoints return JSON except successful DELETE operations.

### Stories

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/stories | List, search and paginate |
| POST | /api/stories | Create |
| GET | /api/stories/:id | Read |
| PATCH | /api/stories/:id | Update |
| POST | /api/stories/:id/publish | Publish |
| DELETE | /api/stories/:id | Delete |

### Scenes

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/stories/:id/scenes | List scenes |
| POST | /api/stories/:id/scenes | Create scene |
| GET | /api/scenes/:id | Read scene |
| PATCH | /api/scenes/:id | Update scene |
| DELETE | /api/scenes/:id | Delete scene |

### Choices

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/scenes/:id/choices | Create choice |
| PATCH | /api/choices/:id | Update choice |
| DELETE | /api/choices/:id | Delete choice |

### Plays

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/plays | Start playthrough |
| GET | /api/plays/:id | Read current state |
| POST | /api/plays/:id/choices | Make a move |

### Status codes

| Status | Meaning |
|---|---|
| 200 | Successful read or update |
| 201 | Successful creation |
| 204 | Successful deletion, empty response |
| 400 | Invalid input or invalid story relationship |
| 404 | Record or route not found |
| 409 | State conflict, publication refusal or uniqueness conflict |
| 500 | Unexpected internal error |

## KNOWN LIMITATIONS

- Single author at a time.
- No authentication or user accounts.
- No permission system.
- No concurrent editing protection.
- No story version history.
- No file uploads.
- No rich-text editor.
- No deployment configuration.
- SQLite is intended for this small university project.
- A playthrough is deleted if its current scene is deleted.
- A published story is automatically unpublished after structural edits.

## Demonstration video

[VIDEO LINK]

## AI assistance statement

[DESCRIBE WHICH PARTS WERE DEVELOPED WITH AI ASSISTANCE, WHAT WAS
REVIEWED, AND WHAT EACH PARTNER CAN EXPLAIN INDEPENDENTLY.]