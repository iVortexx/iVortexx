import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const types = { ".html": "text/html", ".svg": "image/svg+xml" };
createServer(async (req, res) => {
  const path = req.url === "/" ? "preview.html" : req.url.slice(1);
  try {
    const body = await readFile(path);
    res.writeHead(200, { "Content-Type": types[extname(path)] || "text/plain" });
    res.end(body);
  } catch { res.writeHead(404); res.end("not found"); }
}).listen(4173, () => console.log("Preview: http://localhost:4173"));
