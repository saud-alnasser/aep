import { createServer } from "node:http";
import * as events from "./events.mjs";
import { read, write } from "./store.mjs";
import { door, page } from "./views.mjs";

const { Problem } = events;

async function textOf(request) {
  let raw = "";
  for await (const chunk of request) raw += chunk;
  return raw;
}

function parse(raw) {
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch {
    // answered below
  }
  throw new Problem(400, "Please send JSON.");
}

function plain(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    throw new Problem(400, "This name can't be read.");
  }
}

const json = (status, value) => ({ status, type: "application/json", body: JSON.stringify(value) });

async function answer(request, { file, today }) {
  // First all that was sent, then the file: nobody else's sign-up gets in between.
  const sent = await textOf(request);
  const data = read(file);
  const day = today();
  const [root, id, part, name] = request.url.split("?")[0].split("/").slice(1);
  const route = `${request.method} ${root}${id ? "/:id" : ""}${part ? `/${part}` : ""}${name ? "/:name" : ""}`;
  const saved = (reply) => {
    write(file, data);
    return reply;
  };

  switch (route) {
    case "GET ":
      return { status: 200, type: "text/html; charset=utf-8", body: page(events.coming(data, day)) };
    case "GET events":
      return json(200, events.coming(data, day).map(events.summary));
    case "POST events": {
      const event = events.create(data, parse(sent));
      return saved(json(201, events.details(event)));
    }
    case "GET events/:id":
      return json(200, events.details(events.find(data, id)));
    case "PATCH events/:id": {
      const event = events.find(data, id);
      events.setSeats(event, parse(sent), day);
      return saved(json(200, events.details(event)));
    }
    case "GET events/:id/door":
      return { status: 200, type: "text/plain; charset=utf-8", body: door(events.find(data, id)) };
    case "POST events/:id/signups": {
      const event = events.find(data, id);
      return saved(json(201, events.signUp(event, parse(sent), day)));
    }
    case "DELETE events/:id/signups/:name":
      events.cancel(events.find(data, id), plain(name), day);
      return saved({ status: 204 });
    default:
      throw new Problem(404, "There is nothing here.");
  }
}

export function createApp(options) {
  return createServer(async (request, response) => {
    let reply;
    try {
      reply = await answer(request, options);
    } catch (error) {
      if (!(error instanceof Problem)) console.error(error);
      reply = json(error.status ?? 500, { error: error.status ? error.message : "Something went wrong." });
    }
    response.writeHead(reply.status, reply.type ? { "content-type": reply.type } : {});
    response.end(reply.body);
  });
}
