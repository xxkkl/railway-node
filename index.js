const http=require('http'),net=require('net');
const {WebSocketServer}=require('ws');
const PORT=process.env.PORT||8080;
const UUID=process.env.UUID||'12345678-1234-4234-9234-123456789abc';
const uuidBytes=Buffer.from(UUID.replace(/-/g,''),'hex');
let hosts=(process.env.NODE_HOSTS||'').split(',').map(s=>s.trim()).filter(Boolean);
function sub(){const names=['美国加利福尼亚机房','新加坡机房'];const links=hosts.map((h,i)=>`vless://${UUID}@${h}:443?encryption=none&security=tls&type=ws&host=${h}&path=%2Fws#${encodeURIComponent(names[i]||('节点'+(i+1)))}`);return Buffer.from(links.join('\n')).toString('base64');}
const server=http.createServer((req,res)=>{if(req.url==='/'){res.end('ok')}else if(req.url==='/sub'){res.setHeader('content-type','text/plain');res.end(sub())}else{res.statusCode=404;res.end('not found')}});
const wss=new WebSocketServer({server,path:'/ws'});
wss.on('connection',ws=>{ws.once('message',data=>{try{const buf=Buffer.isBuffer(data)?data:Buffer.from(data);if(buf[0]!==0)return ws.close();if(!buf.subarray(1,17).equals(uuidBytes))return ws.close();let i=17;const addLen=buf[i];i+=1+addLen;i+=1;const port=buf.readUInt16BE(i);i+=2;const atyp=buf[i];i+=1;let host='';if(atyp===1){host=[...buf.subarray(i,i+4)].join('.');i+=4}else if(atyp===2){const l=buf[i];i+=1;host=buf.subarray(i,i+l).toString();i+=l}else if(atyp===3){const parts=[];for(let j=0;j<8;j++){parts.push(buf.readUInt16BE(i+j*2).toString(16))}host=parts.join(':');i+=16}else return ws.close();const payload=buf.subarray(i);const tcp=net.connect(port,host,()=>{ws.send(Buffer.from([0,0]));if(payload.length)tcp.write(payload);ws.on('message',d=>tcp.write(d));tcp.on('data',d=>{if(ws.readyState===1)ws.send(d)});});tcp.on('error',()=>ws.close());ws.on('close',()=>tcp.destroy());}catch(e){ws.close()}});});
server.listen(PORT,()=>console.log('listening',PORT));
