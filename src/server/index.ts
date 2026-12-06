import express from "express";
import { resolve } from "node:path";

const app = express();
const port = 3000;
const publicDirectory = resolve(import.meta.dirname, "../../public");
app.use(express.static(publicDirectory));

app.listen(port, () => {
  console.log(`http://localhost:${port} で起動中`);
});
