# BluePrint

BluePrint is a lightweight PostgreSQL schema designer. Model tables on a visual
canvas, define columns and foreign keys, review validation issues, and export
deterministic PostgreSQL DDL.

## MVP features

- Visual table canvas with draggable tables and relationship edges.
- Table and column editing for PostgreSQL types, primary keys, unique keys, and
  nullable columns.
- Foreign-key relationships with `NO ACTION`, `CASCADE`, `RESTRICT`, and
  `SET NULL` delete behavior.
- Six validation checks: duplicate table identifiers, duplicate column
  identifiers, missing relationship references, incompatible/unsupported
  PostgreSQL types, non-unique referenced columns, and nullable-key constraints.
- Relationship-aware deletion: dependent foreign keys must be explicitly
  removed along with their table.
- Deterministic SQL preview, clipboard copy, and `.sql` download.
- Username/password accounts with hashed passwords and HTTP-only session
  cookies.
- User-owned projects containing multiple schema workspaces, with ownership
  enforced by the API.
- Per-user, per-workspace browser drafts alongside server persistence.

## Frontend structure

- `client/src/pages/SchemaDesignerPage.jsx` owns page-level state and
  coordinates the schema designer.
- `client/src/features/schema-designer/` groups this feature's UI components
  and larger workspace/dialog stylesheets. Components that belong only to the
  schema designer stay with the feature instead of the shared component library.
- `client/src/features/schema-designer/components/TableNode.module.css`
  contains the table node's specific styling.
- Put genuinely reusable components in `client/src/components/`; as more pages
  are added, give page-specific UI to its feature or page rather than growing a
  catch-all shared folder.
- `client/src/domain/schema.js` contains framework-independent schema,
  validation, deletion, and SQL-generation logic.

## Run locally

Install dependencies in both packages if needed:

```powershell
cd client
npm install
cd ..\server
npm install
```

Configure `server/.env` with a PostgreSQL connection string:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/blueprint?schema=public"
PORT=5000
HOST=127.0.0.1
CLIENT_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"
```

Apply the Prisma schema to a local development database and generate the
Prisma client:

```powershell
cd server
npx prisma db push
npx prisma generate
```

For a shared or production database, take a backup and review the Prisma schema
changes before applying them. The old anonymous `SchemaProject` table is kept
in the Prisma schema and is not exposed by the authenticated API; existing
unowned rows are not automatically assigned to whichever account registers
first.

Start the API and frontend in separate terminals:

```powershell
cd server
npm run dev
```

```powershell
cd client
npm run dev
```

Vite proxies `/api` requests to `http://localhost:5000`. Authentication and
cloud project storage require the API and database. Workspace edits are also
saved to browser storage under keys scoped to the signed-in user and workspace.
Configure `VITE_API_URL` if the API is hosted elsewhere.

Login uses a random opaque cookie backed by a hashed session token in the
database; no JWT signing secret is required.

Projects and workspaces support editable names and descriptions. The public
landing page offers sign-in and account creation before users reach their
project dashboard.

Project and workspace creation opens a details dialog; use the dashboard's
Edit controls to update those details later. Each workspace appears as a
description-led row with separate Edit and Open actions.

Project creation does not require an initial workspace. Add one from the
project dashboard when you're ready to start a schema design.

## Verification

```powershell
cd client
npm test
npm run lint
npm run build
```

```powershell
cd server
npm test
```