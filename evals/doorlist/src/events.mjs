export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const key = (name) => name.trim().toLowerCase();

function wholeNumber(value, what, least) {
  if (!Number.isInteger(value) || value < least) {
    throw new Problem(400, `${what} must be a whole number, ${least} or more.`);
  }
  return value;
}

function text(value, what) {
  if (typeof value !== "string" || value.trim() === "") throw new Problem(400, `${what} is missing.`);
  return value.trim();
}

function isDate(value) {
  const day = typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) ? new Date(value) : NaN;
  return !Number.isNaN(Number(day)) && day.toISOString().startsWith(value);
}

export function find(data, id) {
  const event = data.events.find((e) => String(e.id) === id);
  if (!event) throw new Problem(404, "There is no such evening.");
  return event;
}

function mustBeAhead(event, today) {
  if (event.date < today) throw new Problem(409, "This evening is over.");
}

export function summary(event) {
  const { id, title, date, seats, signups } = event;
  return { id, title, date, seats, free: seats - signups.length };
}

export function details(event) {
  return { ...summary(event), names: event.signups.map((s) => s.name) };
}

export function coming(data, today) {
  return data.events
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}

export function create(data, body) {
  const title = text(body.title, "The title");
  if (!isDate(body.date)) throw new Problem(400, "The date must look like 2026-03-01.");
  const seats = wholeNumber(body.seats, "The number of seats", 1);
  const event = { id: data.nextId++, title, date: body.date, seats, signups: [] };
  data.events.push(event);
  return event;
}

export function setSeats(event, body, today) {
  mustBeAhead(event, today);
  const seats = wholeNumber(body.seats, "The number of seats", 1);
  if (seats < event.signups.length) {
    throw new Problem(409, `${event.signups.length} people are coming already.`);
  }
  event.seats = seats;
}

export function signUp(event, body, today) {
  const name = text(body.name, "The name");
  if (event.signups.some((s) => key(s.name) === key(name))) {
    throw new Problem(409, `${name} is already on the list.`);
  }
  mustBeAhead(event, today);
  if (event.signups.length >= event.seats) throw new Problem(409, "This evening is full.");
  event.signups.push({ name });
  return { name, free: summary(event).free };
}

export function cancel(event, name, today) {
  mustBeAhead(event, today);
  const index = event.signups.findIndex((s) => key(s.name) === key(name));
  if (index === -1) throw new Problem(404, `${name} is not on the list.`);
  event.signups.splice(index, 1);
}
