import { createProxyMiddleware } from 'http-proxy-middleware';

const dashboardPath = '/skillshare-vr';
const roomSocketPath = '/classroom';

export function addVrDashboard(app, server) {
  const target = process.env.SKILLSHARE_VR_URL || 'http://127.0.0.1:8080';
  const unavailable = (_error, _request, response) => {
    if ('writeHead' in response) {
      if (!response.headersSent) response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('SkillShare VR classroom service is unavailable.');
    } else {
      response.destroy();
    }
  };

  app.use((request, response, next) => {
    if (request.path === dashboardPath) return response.redirect(308, dashboardPath + '/' + request.url.slice(dashboardPath.length));
    next();
  });

  app.use(createProxyMiddleware({
    target,
    pathFilter: pathname => pathname.startsWith(dashboardPath + '/'),
    pathRewrite: { ['^' + dashboardPath]: '' },
    proxyTimeout: 8000,
    on: { error: unavailable },
  }));

  const roomProxy = createProxyMiddleware({
    target,
    pathFilter: pathname => pathname === roomSocketPath,
    on: { error: unavailable },
  });
  // Keep the incoming Host and Origin intact for HybridServer's same-origin check.
  server.on('upgrade', (request, socket, head) => {
    if (request.url === roomSocketPath) roomProxy.upgrade(request, socket, head);
    else socket.destroy();
  });
}
