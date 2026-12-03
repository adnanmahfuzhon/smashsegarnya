// Builds the serverless copy in docs/ (Sport Segar home at index.html, tennis at tenis.html) (served by GitHub Pages): node build-pages.js
const fs = require('fs'), path = require('path');
const pub = path.join(__dirname, 'public'), out = path.join(__dirname, 'docs');
fs.mkdirSync(path.join(out, 'vendor'), { recursive: true });
for (const f of ['three.min.js', 'peerjs.min.js', 'qrcode.js']) fs.copyFileSync(path.join(pub, 'vendor', f), path.join(out, 'vendor', f));
fs.copyFileSync(path.join(pub, 'p2p.js'), path.join(out, 'p2p.js'));
fs.copyFileSync(path.join(pub, 'peer-mqtt.js'), path.join(out, 'peer-mqtt.js'));
fs.cpSync(path.join(pub, 'audio'), path.join(out, 'audio'), { recursive: true });
const inject = (role) => `<script>window.SS_P2P=${JSON.stringify(role)}</script><script src="vendor/peerjs.min.js"></script><script src="vendor/qrcode.js"></script><script src="p2p.js"></script>`;
// big-screen pages: ONLINE (tennis + bowling) goes over a public MQTT broker, phones stay on PeerJS
const injectHost = inject('host') + '<script src="peer-mqtt.js"></script>';
let host = fs.readFileSync(path.join(pub, 'host.html'), 'utf8').replace('<script src="/vendor/peerjs.min.js"></script>\n<script src="/peer-relay.js"></script>\n', '').replace('<script src="/vendor/three.min.js"></script>', injectHost + '\n<script src="vendor/three.min.js"></script>');
fs.writeFileSync(path.join(out, 'tenis.html'), host);
// Sport Segar home + Strike Segar bowling (index.html) and its phone page (remote.html)
fs.cpSync(path.join(pub, 'sport'), path.join(out, 'sport'), { recursive: true });
fs.cpSync(path.join(pub, 'img'), path.join(out, 'img'), { recursive: true });
let hub = fs.readFileSync(path.join(pub, 'index.html'), 'utf8').replace('<script src="/vendor/peerjs.min.js"></script>\n<script src="/peer-relay.js"></script>\n', '').replace('<script src="/vendor/three.min.js"></script>', injectHost + '\n<script src="vendor/three.min.js"></script>');
fs.writeFileSync(path.join(out, 'index.html'), hub);
let remote = fs.readFileSync(path.join(pub, 'remote.html'), 'utf8').replace('<script>\n{', inject('phone') + '\n<script>\n{');
fs.writeFileSync(path.join(out, 'remote.html'), remote);
let play = fs.readFileSync(path.join(pub, 'play.html'), 'utf8').replace('<script>\n{', inject('phone') + '\n<script>\n{');
fs.writeFileSync(path.join(out, 'play.html'), play);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('docs/ siap');
