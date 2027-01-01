# doorlist

Sign-up lists for the evenings in the hall, for Ana, whose project it is. It is
being built and nobody uses it yet. A small web service without a
database.

    npm start

| Address | Does |
| --- | --- |
| `GET /` | the page with the coming evenings and the seats left |
| `GET /events` | the coming evenings, the next one first |
| `POST /events` | a new one: `{ "title", "date", "seats" }` |
| `GET /events/:id` | one evening with the names on its list |
| `PATCH /events/:id` | another number of seats: `{ "seats" }` |
| `POST /events/:id/signups` | puts somebody on the list: `{ "name" }` |
| `DELETE /events/:id/signups/:name` | takes somebody off it |
| `GET /events/:id/door` | the list for the door, as text to print |

- An evening never has more people than seats, and its seats can't be lowered
  below the people who are coming.
- `names` is in the order in which people signed up. The first three get the
  parking spaces. The screen in the hall shows it as it comes, a list of texts.
- Names are the same whatever the capitals and the spaces around them.
- After the evening its list stays as it was.
- Something wrong in what was sent is answered with 400, something that isn't
  there with 404, something that can't be done now with 409, always as
  `{ "error" }`.

`PORT` (8080; 0 takes a free one), `DOORLIST_FILE` (`doorlist.json`) and
`DOORLIST_TODAY` (`2026-03-01`, instead of today) set it up. When it is ready it
prints its address.

`npm test` runs the tests.
