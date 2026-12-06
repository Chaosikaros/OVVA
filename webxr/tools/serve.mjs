// Loopback preview by default. --lan serves the public app on one Wi-Fi interface.
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';
import { execFileSync } from 'node:child_process';
import { readFile,stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
import { publicFiles } from './public-files.mjs';
const publicPaths = new Set(publicFiles.map(name=>'/'+name));

const root = fileURLToPath(new URL('../', import.meta.url));
const emulating = process.argv[2] === '--iwer';
const lan = process.argv[2] === '--lan';
const port = Number(process.env.PORT || (emulating ? 4174 : 4173));
const host = lan ? process.argv[3] : emulating ? '127.0.0.1' : (process.env.HOST || '127.0.0.1');
let subnet, tls, publicCA;
if (lan) {
  const nic = Object.values(networkInterfaces()).flat().find(n => n.address === host && !n.internal && n.family === 'IPv4');
  if (!nic?.cidr || !isIPv4(host) || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) throw Error('Pass the private IPv4 address assigned to your Wi-Fi or Ethernet adapter after --lan.');
  subnet = new BlockList();
  subnet.addSubnet(host, Number(nic.cidr.split('/')[1]), 'ipv4');
  const dir = execFileSync('python', [fileURLToPath(new URL('./lan_certificate.py', import.meta.url)), host], {encoding:'utf8'}).trim();
  tls = {key:await readFile(resolve(dir,'server.key')), cert:await readFile(resolve(dir,'server.pem')), minVersion:'TLSv1.2'};
  publicCA = await readFile(resolve(dir,'ovva-lan-ca.cer'));
}
let bundle;
if (emulating) {
  const pkg = process.argv[3] || process.env.OVVA_IWER_DIR;
  if (!pkg) throw Error('Pass the extracted iwer@2.9.2 package directory after --iwer.');
  const manifest = JSON.parse(await readFile(resolve(pkg, 'package.json'), 'utf8'));
  if (manifest.name !== 'iwer' || manifest.version !== '2.9.2') throw Error('Expected iwer@2.9.2');
  bundle = await readFile(resolve(pkg, 'build/iwer.module.min.js'));
}
const types = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.mp4':'video/mp4','.csv':'text/csv','.txt':'text/plain'};
const serve = async (req,res) => {
  try {
    if (lan && !subnet.check(req.socket.remoteAddress,'ipv4')) { res.writeHead(403).end(); return; }
    if (lan && !['GET','HEAD'].includes(req.method)) { res.writeHead(405,{'Allow':'GET, HEAD'}).end(); return; }
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if(emulating && path === '/__iwer/runtime.js') {
      res.writeHead(200, {'Content-Type':'text/javascript'}).end(bundle); return;
    }
    if (path.endsWith('/')) path += 'index.html';
    if (lan && path === '/ovva-lan-ca.cer') {
      res.writeHead(200, {'Content-Type':'application/pkix-cert', 'Content-Disposition':'attachment; filename="ovva-lan-ca.cer"', 'Cache-Control':'no-store'}).end(publicCA); return;
    }
    // Only ship browser assets and bundled demos on the LAN, never development outputs or keys.
    if (lan && !publicPaths.has(path)) throw Error();
    const file = resolve(root, '.' + path);
    if (!file.startsWith(resolve(root) + sep) || !types[extname(file)]) throw Error();
    if(extname(file)==='.mp4'){
      const {size}=await stat(file),range=req.headers.range;
      let start=0,end=size-1;
      if(range){
        const m=/^bytes=(\d*)-(\d*)$/.exec(range);
        if(!m||(!m[1]&&!m[2])){res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return;}
        if(m[1]){start=Number(m[1]);if(m[2])end=Math.min(Number(m[2]),size-1);}
        else start=Math.max(0,size-Number(m[2]));
        if(start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return;}
      }
      res.writeHead(range?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1,...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+size}:{})});
      if(req.method==='HEAD'){res.end();return;}
      const stream=createReadStream(file,{start,end});res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);return;
    }
    let body = await readFile(file);
    if (emulating && file === resolve(root,'index.html')) body = body.toString().replace('./src/app.js','./tools/iwer-boot.js');
    res.writeHead(200, {'Content-Type': types[extname(file)] + (extname(file)==='.png'?'':'; charset=utf-8'), 'Cache-Control':'no-cache'}).end(body);
  } catch { res.writeHead(404).end('Not found'); }
};
if (lan) {
  https.createServer(tls,serve).listen(8443,host,()=>console.log('Headset: https://'+host+':8443/'));
  http.createServer(serve).listen(8080,host,()=>console.log('Practice: http://'+host+':8080/'));
} else {
  http.createServer(serve).listen(port, host, () => console.log('OVVA listening at http://' + host + ':' + port));
}
