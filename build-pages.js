// Builds the serverless copy in docs/ (served by GitHub Pages): node build-pages.js
const fs = require('fs'), path = require('path');
const pub = path.join(__dirname, 'public'), out = path.join(__dirname, 'docs');
fs.mkdirSync(path.join(out, 'vendor'), { recursive: true });
for (const f of ['three.min.js', 'peerjs.min.js', 'qrcode.js']) fs.copyFileSync(path.join(pub, 'vendor', f), path.join(out, 'vendor', f));
fs.copyFileSync(path.join(pub, 'p2p.js'), path.join(out, 'p2p.js'));
fs.cpSync(path.join(pub, 'audio'), path.join(out, 'audio'), { recursive: true });
const inject = (role) => `<script>window.SS_P2P=${JSON.stringify(role)}</script><script src="vendor/peerjs.min.js"></script><script src="vendor/qrcode.js"></script><script src="p2p.js"></script>`;
let host = fs.readFileSync(path.join(pub, 'host.html'), 'utf8').replace('<script src="/vendor/peerjs.min.js"></script>\n', '').replace('<script src="/vendor/three.min.js"></script>', inject('host') + '\n<script src="vendor/three.min.js"></script>');
fs.writeFileSync(path.join(out, 'index.html'), host);
let play = fs.readFileSync(path.join(pub, 'play.html'), 'utf8').replace('<script>\n{', inject('phone') + '\n<script>\n{');
fs.writeFileSync(path.join(out, 'play.html'), play);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('docs/ siap');
