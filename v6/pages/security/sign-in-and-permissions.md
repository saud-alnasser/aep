---
when: sign-in, sessions, roles or who may see and do what is built or changed
---
# Sign-in and permissions

**How sure:** written from sources and practice; no test job has used this page yet.

Use the framework's or a service's own sign-in. One's own is a last resort.

- **Every request is checked on the server,** also where the button is hidden. Ask two things: who is it, and may this one do this to this very thing?
- **A number in an address is no right.** Try each call with another user's number, without a sign-in, and with a lower role.
- **Closed by default.** A new path that nobody thought about lets nobody in.
- Passwords are kept with a slow method made for them, such as Argon2id or bcrypt. Never encrypted, never in a log.
- Session cookies: `HttpOnly`, `Secure`, `SameSite`. A new session at sign-in; signing out and a new password end the old ones on the server. A request that changes something also carries the framework's token against forged requests.
- A link for a new password works once and for a short time. The answer is the same whether the address is known or not.
- Tries are limited, by account and by sender.
- Going back to an address from the request: only to one on a list.
- A role cannot be sent along by the user, also not as an extra field in a form.

**Prove:** two users and one admin. Each call that reads or changes something,
tried as the wrong one of them, is refused, and a test holds that.
