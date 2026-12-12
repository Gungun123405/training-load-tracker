## Entry 1
- Task: Review db.js and server.js for failure cases
- What I asked Code0: Review db.js and server.js for failure cases. What happens if the database drops after the server starts?
- What it produced: It said the server keeps running if the database drops, and that /health always returns ok even when the database is down. It suggested a /ready route, connection event logging, retry on startup and graceful shutdown.
- What I verified or changed myself: I fixed several bugs in my own code before the review (wrong catch syntax, wrong capitalisation of conn.connection.host, missing connectdb() call). I added /ready and connection logging. I chose not to add startup retries or graceful shutdown in v1 to keep scope small.
- Outcome: /ready returns 200 when the database is connected and 503 when it isn't.