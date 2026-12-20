#!/bin/sh
set -eu
# Use a separate namespace for this demo, including its migration history.
export DATABASE_URL="$(node -e "const u=new URL(process.env.DATABASE_URL);u.searchParams.set('schema','studio');u.searchParams.set('connection_limit','3');console.log(u.href)")"
npx prisma migrate deploy
npm run seed -- --if-empty
exec node dist/index.js
