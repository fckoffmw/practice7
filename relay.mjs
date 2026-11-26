import http from 'node:http';
import {timingSafeEqual} from 'node:crypto';
const expected = Buffer.from('Token '+process.env.BOOKSTACK_API_ID+':'+process.env.BOOKSTACK_API_SECRET);
if (!process.env.BOOKSTACK_API_SECRET || !process.env.BOOKSTACK_API_ID) throw Error('Загрузите параметры из .env');
http.createServer((req,res)=>{
  const path = new URL(req.url,'http://localhost').pathname;
  const actual = Buffer.from(req.headers.authorization || '');
  const allowed = path === '/api/pages' && ['GET','POST'].includes(req.method) ||
    /^\/api\/pages\/\d+$/.test(path) && req.method === 'PUT';
  if (!allowed || actual.length !== expected.length || !timingSafeEqual(actual,expected)) {
    res.writeHead(403).end(); return;
  }
  const proxy=http.request({hostname:'127.0.0.1',port:6877,path:req.url,method:req.method,
    headers:{authorization:req.headers.authorization,accept:'application/json','content-type':'application/json'}}, upstream=>{
    res.writeHead(upstream.statusCode,{'content-type':'application/json'});upstream.pipe(res);
  });
  proxy.on('error',()=>res.writeHead(502).end());req.pipe(proxy);
}).listen(6878,'127.0.0.1');
