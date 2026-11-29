import http from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT=path.dirname(fileURLToPath(import.meta.url)), PUBLIC=path.resolve(ROOT,"../public");
const DATA_DIR=path.resolve(process.env.DATA_DIR||"./.data"), CONFIG_FILE=path.join(DATA_DIR,"config.json");
const PORT=Number(process.env.PORT||4096), HOST=process.env.HOST||"127.0.0.1", ADMIN_PASSWORD=process.env.ADMIN_PASSWORD||"";
const defaults={baseUrl:"https://api.openai.com/v1",apiKey:"",model:"",providerName:"Custom API",systemPrompt:""}; let config={...defaults};
async function load(){await mkdir(DATA_DIR,{recursive:true});try{config={...defaults,...JSON.parse(await readFile(CONFIG_FILE,"utf8"))}}catch(e){if(e.code!=="ENOENT")console.error(e)}}
async function save(v){config={...config,...v};await writeFile(CONFIG_FILE,JSON.stringify(config,null,2),{mode:0o600})}
function send(res,status,data){res.writeHead(status,{"content-type":"application/json; charset=utf-8","cache-control":"no-store"});res.end(JSON.stringify(data))}
function body(req,limit=8*1024*1024){return new Promise((resolve,reject)=>{let s="",n=0;req.on("data",c=>{n+=c.length;if(n>limit){reject(Error("Request too large"));req.destroy()}else s+=c});req.on("end",()=>{try{resolve(s?JSON.parse(s):{})}catch{reject(Error("Invalid JSON"))}});req.on("error",reject)})}
function auth(req){return !ADMIN_PASSWORD||req.headers.authorization==="Bearer "+ADMIN_PASSWORD||req.headers["x-admin-password"]===ADMIN_PASSWORD}
function base(v){const u=new URL(v);if(!["http:","https:"].includes(u.protocol))throw Error("Only HTTP/HTTPS upstream URLs are supported");return u.toString().replace(/\/+$/,"")}
function endpoint(s){const b=base(config.baseUrl);return b.endsWith("/v1")?b+s:b+"/v1"+s}
async function chat(req,res){let data;try{data=await body(req)}catch(e){return send(res,400,{error:{message:e.message,type:"invalid_request_error"}})}
 const model=data.model||config.model;if(!model)return send(res,400,{error:{message:"Set a default model in the dashboard or pass model in the request.",type:"invalid_request_error"}});
 const messages=Array.isArray(data.messages)?[...data.messages]:[];if(config.systemPrompt&&!messages.some(m=>m.role==="system"))messages.unshift({role:"system",content:config.systemPrompt});
 const headers={"content-type":"application/json",accept:data.stream?"text/event-stream":"application/json"};if(config.apiKey)headers.authorization="Bearer "+config.apiKey;
 let upstream;try{upstream=await fetch(endpoint("/chat/completions"),{method:"POST",headers,body:JSON.stringify({...data,model,messages}),signal:AbortSignal.timeout(300000)})}catch(e){return send(res,502,{error:{message:"Upstream connection failed: "+e.message,type:"upstream_connection_error"}})}
 res.writeHead(upstream.status,{"content-type":upstream.headers.get("content-type")||"application/json","cache-control":"no-cache","x-accel-buffering":"no"});if(!upstream.body)return res.end();try{for await(const chunk of upstream.body)res.write(chunk);res.end()}catch{res.destroy()}
}
const server=http.createServer(async(req,res)=>{const u=new URL(req.url,"http://localhost");
 if(req.method==="GET"&&u.pathname==="/health")return send(res,200,{ok:true,service:"OpenCodeTunnel",version:"0.1.0"});
 if(req.method==="GET"&&u.pathname==="/"){try{const html=await readFile(path.join(PUBLIC,"index.html"));res.writeHead(200,{"content-type":"text/html; charset=utf-8"});return res.end(html)}catch{return send(res,500,{error:"Dashboard missing"})}}
 if((u.pathname==="/api/config")&&!auth(req))return send(res,401,{error:"Unauthorized"});
 if(req.method==="GET"&&u.pathname==="/api/config")return send(res,200,{...config,apiKey:config.apiKey?"••••••••":"",hasApiKey:Boolean(config.apiKey)});
 if(req.method==="POST"&&u.pathname==="/api/config"){try{const d=await body(req,65536),v={};if(typeof d.baseUrl==="string")v.baseUrl=base(d.baseUrl);if(typeof d.apiKey==="string"&&d.apiKey!=="••••••••")v.apiKey=d.apiKey;for(const k of ["model","providerName","systemPrompt"])if(typeof d[k]==="string")v[k]=d[k];await save(v);return send(res,200,{ok:true})}catch(e){return send(res,400,{error:e.message})}}
 if(req.method==="GET"&&u.pathname==="/v1/models"){const h={};if(config.apiKey)h.authorization="Bearer "+config.apiKey;try{const r=await fetch(endpoint("/models"),{headers:h,signal:AbortSignal.timeout(20000)}),d=await r.json().catch(()=>({}));if(!r.ok)return send(res,r.status,d);d.data=d.data||[];if(config.model&&!d.data.some(x=>x.id===config.model))d.data.unshift({id:config.model,object:"model",owned_by:"custom"});return send(res,200,d)}catch(e){return send(res,200,{object:"list",data:config.model?[{id:config.model,object:"model",owned_by:"configured"}]:[],warning:e.message})}}
 if(req.method==="POST"&&u.pathname==="/v1/chat/completions")return chat(req,res);
 if(u.pathname.startsWith("/v1/"))return send(res,501,{error:{message:"Only /v1/models and /v1/chat/completions are implemented in this version.",type:"not_implemented"}});
 return send(res,404,{error:"Not found"});
});
await load();server.listen(PORT,HOST,()=>console.log("OpenCodeTunnel listening on http://"+HOST+":"+PORT));
