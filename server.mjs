import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.woff2':'font/woff2', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.pbf':'application/x-protobuf', '.LICENSE':'text/plain'};
const port = Number(process.env.PORT || 4173);
createServer(async (req,res) => {
  try {
    let url = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(url==='/') url='/index.html';
    const file = path.resolve(root,'.'+url);
    const ext = path.extname(file);
    if (!file.startsWith(root) || !Object.hasOwn(types,ext) || !['HEAD','GET'].includes(req.method)) throw Error();
    const data = await readFile(file);
    res.writeHead(200,{'Content-Type':types[ext]+(types[ext].startsWith('text/') ? '; charset=utf-8' : ''),'Cache-Control':url.startsWith('/assets/')||url.startsWith('/vendor/')?'max-age=3600':'no-cache','X-Content-Type-Options':'nosniff'});
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
}).listen(port,'127.0.0.1',()=>console.log('ShipScale is running at http://localhost:'+port));
