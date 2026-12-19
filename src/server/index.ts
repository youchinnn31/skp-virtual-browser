import express from "express";
import { resolve } from "node:path";
import {readFile} from "node:fs/promises";
import {WebSocket,WebSocketServer} from "ws";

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
const server=app.listen(port, () => {
  console.log(`http://localhost:${port} で起動中`);
});

//WSサーバの初期化
const wss = new WebSocketServer({ server, path: "/ws/skp", perMessageDeflate: false });

const archivePath=resolve(publicDirectory,"fixtures/yahoo4/layers.tar.zst");

wss.on("connection",(ws)=>{
  ws.on("error",console.error);
  ws.on("message",async(data, isBinary)=>{
    try{
      if (isBinary) {
        throw new Error("要求はJSONテキストで送ってください");
      }
      const request: unknown=JSON.parse(data.toString());
      if(typeof request!=="object"||
        request === null ||
        !("action" in request) ||
        request.action !== "get-skp"
      ){
        throw new Error("未対応の要求です");
      }
      const archive=await readFile(archivePath);
      if(ws.readyState===WebSocket.OPEN){
        ws.send(archive, { binary: true });
      }
    }catch(error){
      if(ws.readyState===WebSocket.OPEN){
        ws.send(JSON.stringify({
          type: "error",
          //errorはunknown型
          message: error instanceof Error ? error.message : "SKPファイルの取得に失敗しました",
        }));
      }
    }
  })
})
