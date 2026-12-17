#!/usr/bin/env node
// Creates the admin account, or resets its password, then exits.
//
//   DATABASE_URL=postgres://... ADMIN_EMAIL=admin@payandserve.in ADMIN_PASSWORD='...' \
//     node scripts/create-admin.mjs
//
// On Render you don't need this: set ADMIN_EMAIL and ADMIN_PASSWORD on the
// service and the account is created on the next deploy (scripts/migrate.mjs).
if (!process.env.DATABASE_URL || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
  console.error("Set DATABASE_URL, ADMIN_EMAIL and ADMIN_PASSWORD.");
  process.exit(1);
}
await import("./migrate.mjs");
