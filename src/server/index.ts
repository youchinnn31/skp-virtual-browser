import express from "express";
import { resolve } from "node:path";

const app = express();
const port = 3000;
const publicDirectory = resolve(import.meta.dirname, "../../public");
app.use(express.static(publicDirectory));
const clientDirectory = resolve(import.meta.dirname, "../client");
app.use("/client", express.static(clientDirectory));
const canvasKitDirectory = resolve(
  import.meta.dirname,
  "../../node_modules/canvaskit-wasm/bin",
);
app.use("/canvasKit", express.static(canvasKitDirectory));
app.listen(port, () => {
  console.log(`http://localhost:${port} で起動中`);
});
