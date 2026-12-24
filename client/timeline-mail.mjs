import {resolve} from 'node:path';
import {loadEnv} from 'vite';
import {handleReport} from '../../functions/api/send-timeline-report.js';

function install(server) {
  const {root,mode} = server.config;
  const env = {...loadEnv(mode,resolve(root,'..'),'RESEND_'), ...loadEnv(mode,root,'RESEND_')};
  server.middlewares.use('/api/send-timeline-report',async (req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json');
    const host = req.headers.host;
    if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
        || !/^(127\.0\.0\.1|localhost):\d+$/.test(host) || req.url !== '/') {
      res.statusCode=403;
      res.end('{"ok":false}');
      return;
    }
    try {
      const request = new Request('http://'+host+'/api/send-timeline-report',{
        headers:req.headers, method:req.method,
        ...(req.method==='POST' ? {body:req,duplex:'half'} : {})
      });
      const response = await handleReport(request,env,true);
      res.statusCode=response.status;
      res.end(await response.text());
    } catch {
      res.statusCode=500;
      res.end('{"ok":false}');
    }
  });
}
export const timelineMail = () => ({
  name:'maison-timeline-mail', configureServer:install, configurePreviewServer:install
});
