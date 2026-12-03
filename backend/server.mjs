import http from 'node:http';
const origin='https://natashacastilho85.github.io';
const attempts=new Map();
function valid(k){if(!/^\d{44}$/.test(k)||k.slice(20,22)!=='55')return false;let sum=0;for(let i=42,w=2;i>=0;i--,w=w===9?2:w+1)sum+=Number(k[i])*w;return Number(k[43])===(11-sum%11>=10?0:11-sum%11)}
http.createServer(async(req,res)=>{
const h={'Cache-Control':'no-store','Content-Type':'application/json','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Vary':'Origin'};
const reply=(status,data)=>{res.writeHead(status,h);res.end(JSON.stringify(data))};
if(req.method==='GET'&&req.url==='/')return reply(200,{status:'online',app:'Malte 012'});
if(req.headers.origin!==origin)return reply(403,{erro:'Origem não permitida'});
if(req.method==='OPTIONS'){res.writeHead(204,h);return res.end()}
if(req.method!=='POST'||req.url!=='/consulta')return reply(404,{erro:'Rota inválida'});
const supplied=(req.headers.authorization||'').match(/^Bearer ([^\s]+)$/i)?.[1];
if(!supplied||supplied.length>8192)return reply(401,{erro:'Entre no aplicativo para consultar notas.'});
try{const auth=await fetch('https://bgrcdlqygrqhcpcuddbw.supabase.co/auth/v1/user',{headers:{apikey:'sb_publishable_cC0B3hDTzs8PViBlVwU0_g_z5k9yMCd',Authorization:'Bearer '+supplied},signal:AbortSignal.timeout(12000)});if(!auth.ok)return reply(401,{erro:'Sessão inválida. Entre novamente no aplicativo.'});const user=await auth.json();if(user.id!=='1f7addc3-8555-46dc-ae85-77d773a134a3'||!user.email_confirmed_at)return reply(403,{erro:'Conta sem autorização para consulta fiscal.'});}catch{return reply(503,{erro:'Não foi possível validar a sessão. Tente novamente.'})}
const now=Date.now();for(const [k,v] of attempts)if(now-v.start>60000)attempts.delete(k);const ip=req.socket.remoteAddress||'unknown',a=attempts.get(ip)||{start:now,n:0};if(++a.n>10)return reply(429,{erro:'Limite temporário de consultas'});attempts.set(ip,a);
try{let body='';for await(const chunk of req){body+=chunk;if(body.length>2048)return reply(413,{erro:'Pedido muito grande'})}const {chave}=JSON.parse(body);if(!valid(chave))return reply(400,{erro:'Chave NF-e inválida ou modelo não suportado'});
const upstream=await fetch('https://consultadanfe.com/api/v1/consulta',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({chave,format:'json'}),signal:AbortSignal.timeout(45000)});
const data=await upstream.json();if(!upstream.ok||typeof data.xml_base64!=='string'||data.chave!==chave)return reply(upstream.ok?502:upstream.status,{erro:'XML não disponível na consulta fiscal',codigo:upstream.headers.get('X-Error-Code')||null});
return reply(200,{status:'ok',chave,xml_base64:data.xml_base64});
}catch{return reply(502,{erro:'Falha na consulta fiscal. Tente novamente ou importe o XML.'})}
}).listen(Number(process.env.PORT)||10000,'0.0.0.0');
