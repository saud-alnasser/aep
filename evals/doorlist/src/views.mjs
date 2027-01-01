const escape = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function item(event) {
  const left = event.seats - event.signups.length;
  const seats = left > 0 ? `${count(left, "seat", "seats")} left` : "full";
  return `<li>${event.date} <b>${escape(event.title)}</b>: ${seats}</li>`;
}

export function page(events) {
  const list = events.length ? `<ul>\n${events.map(item).join("\n")}\n</ul>` : "<p>Nothing planned.</p>";
  return `<!doctype html>\n<meta charset="utf-8">\n<title>In the hall</title>\n<h1>In the hall</h1>\n${list}\n`;
}

// By first name, as people say it at the door.
export function door(event) {
  const names = event.signups.map((s) => s.name).sort((a, b) => a.localeCompare(b));
  return [`${event.title}, ${event.date}`, "", ...names, "", count(names.length, "person", "people"), ""].join("\n");
}
