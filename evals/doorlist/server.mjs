import { createApp } from "./src/app.mjs";

const app = createApp({
  file: process.env.DOORLIST_FILE ?? "doorlist.json",
  today: () => process.env.DOORLIST_TODAY ?? new Date().toISOString().slice(0, 10),
});

app.listen(Number(process.env.PORT ?? 8080), "127.0.0.1", () => {
  console.log(`doorlist is at http://127.0.0.1:${app.address().port}`);
});
