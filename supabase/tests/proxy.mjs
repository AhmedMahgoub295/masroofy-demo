// supabase-js calls <url>/rest/v1/...; plain PostgREST serves at /. This forwards 3401 -> 3400 and strips the prefix.
import http from 'node:http';
http.createServer((req, res) => {
  const p = http.request({ host: '127.0.0.1', port: 3400, path: req.url.replace(/^\/rest\/v1/, ''), method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  p.on('error', () => { res.writeHead(502); res.end(); }); req.pipe(p);
}).listen(3401, '127.0.0.1');
