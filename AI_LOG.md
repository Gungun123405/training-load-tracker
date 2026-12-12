## Entry 1
- Task: Review db.js and server.js for failure cases
- What I asked Code0: Review db.js and server.js for failure cases. What happens if the database drops after the server starts?
- What it produced: It said the server keeps running if the database drops, and that /health always returns ok even when the database is down. It suggested a /ready route, connection event logging, retry on startup and graceful shutdown.
- What I verified or changed myself: I fixed several bugs in my own code before the review (wrong catch syntax, wrong capitalisation of conn.connection.host, missing connectdb() call). I added /ready and connection logging. I chose not to add startup retries or graceful shutdown in v1 to keep scope small.
- Outcome: /ready returns 200 when the database is connected and 503 when it isn't.


## Entry 2
- **Task:** Security review of the register and login controller and auth routes.
- **What I asked Code0:** "Review authController.js for security issues and edge cases."
- **What it produced:** Two findings. (1) Medium: the register and login routes have no rate limiting, so repeated requests could be used for password guessing or to overload the server with bcrypt work. (2) Low: bcrypt only uses the first 72 bytes of a password, and the code only checked a minimum length, so different long passwords sharing the same first 72 bytes would be treated as the same password. It reported no other issues.
- **What I verified or changed myself:**
  - I built the validation in the controller with guidance from an AI chat assistant, then tested it in Thunder Client: valid register, duplicate email, short password, invalid timezone, missing fields, invalid email format, valid login, wrong password, unknown email, an empty body, and an object instead of a string for the email (`{"$gt":""}`), which is rejected with 400.
  - I debugged two "Cannot find module" crashes caused by files that were missing or in the wrong folder.
  - For finding 2, I reproduced the problem before fixing it: I registered with 72 "a" characters followed by "X", then logged in with 72 "a" characters followed by "Y", and the login succeeded (200). That confirmed bcrypt ignores bytes after 72. I then added a `Buffer.byteLength` check to both register and login. After the fix, the same 73-byte login attempt returns 401.
  - For finding 1, I agree it is valid. I am deferring rate limiting until the core API is finished. I plan to add `express-rate-limit` on the auth routes and disable it in test mode. Behind a proxy it will also need the trust proxy setting, which I will note in the README.
- **Outcome:** Register and login work and the validation cases I tested return the expected status codes. Passwords are limited to 72 bytes. Rate limiting is planned but not yet implemented.