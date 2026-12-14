/**
 * Used in local environment:
 *   Request proxy to rewrite URLs and prevent CORS errors
 */
const onProxyRes = function (_proxyRes, req, res) {
  if (req.method.toUpperCase() === 'OPTIONS') {
    res.setHeader('Allow', 'GET, POST, HEAD, PUT, DELETE, OPTIONS')
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', '*')
    res.setHeader('Access-Control-Allow-Headers', '*')
    return res.send('')
  }
}

const PROXY_CONFIG = [
  {
    context: ['/bff'],
    target: 'http://<%= bffName %>:8080',
    secure: false,
    pathRewrite: { '^.*/bff': '' },
    changeOrigin: true,
    logLevel: 'debug',
    onProxyRes: onProxyRes
  },
  {
    context: ['/mfe/<%= fileName %>'],
    target: 'http://localhost:4200',
    secure: false,
    pathRewrite: { '^.*/mfe/<%= fileName %>': '' },
    changeOrigin: true,
    logLevel: 'debug',
    onProxyRes: onProxyRes
  }
]

module.exports = PROXY_CONFIG
