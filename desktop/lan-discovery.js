"use strict";
const dgram=require("node:dgram");
const os=require("node:os");
const crypto=require("node:crypto");
const {createDiscoveryPacket,parseDiscoveryPacket}=require("../domain/lan-discovery");
const PORT=41234,INTERVAL_MS=5000,PEER_TTL_MS=30000,MAX_PEERS=128,MAX_SEEN_NONCES=2048;
function rememberBounded(map,key,value,limit){
 if(map.has(key))map.delete(key);
 while(map.size>=limit){const oldest=map.keys().next().value;if(oldest===undefined)break;map.delete(oldest);}
 map.set(key,value);
}
function getBroadcastAddresses(){
 const result=new Set(["255.255.255.255"]);
 for(const entries of Object.values(os.networkInterfaces()))for(const item of entries||[]){
  if(item.internal||(item.family!=="IPv4"&&item.family!==4)||!item.address||!item.netmask)continue;
  const ip=item.address.split(".").map(Number),mask=item.netmask.split(".").map(Number);
  if(ip.length!==4||mask.length!==4||ip.some(n=>!Number.isInteger(n)||n<0||n>255)||mask.some(n=>!Number.isInteger(n)||n<0||n>255))continue;
  const broadcast=ip.map((n,i)=>(n&mask[i])|(~mask[i]&255)).join(".");
  if(broadcast!=="0.0.0.0"&&broadcast!=="255.255.255.255")result.add(broadcast);
 }
 return [...result];
}
function startLanDiscovery(options={}){
 const instanceId=options.instanceId||crypto.randomUUID(),deviceName=String(options.deviceName||"PAMS").slice(0,80);
 const peers=new Map(),seenNonces=new Map();let closed=false,timer=null;
 const socket=dgram.createSocket({type:"udp4",reuseAddr:true});
 function publish(){
  if(closed)return;
  const now=Date.now();
  for(const [key,peer] of peers)if(now-Date.parse(peer.lastSeenAt)>PEER_TTL_MS)peers.delete(key);
  for(const [key,stamp] of seenNonces)if(now-stamp>PEER_TTL_MS)seenNonces.delete(key);
  const packet=createDiscoveryPacket(instanceId,deviceName,now);
  for(const address of getBroadcastAddresses())socket.send(packet,PORT,address,()=>{});
 }
 socket.on("message",(message,rinfo)=>{
  if(closed||rinfo.port!==PORT)return;
  try{
   const peer=parseDiscoveryPacket(message,rinfo.address,instanceId);
   const nonce=JSON.parse(message.toString("utf8")).nonce;
   const replayKey=peer.instanceId+":"+nonce;if(seenNonces.has(replayKey))return;
   rememberBounded(seenNonces,replayKey,Date.now(),MAX_SEEN_NONCES);
   rememberBounded(peers,peer.instanceId,peer,MAX_PEERS);
  }catch{}
 });
 socket.on("error",()=>{});
 socket.bind(PORT,"0.0.0.0",()=>{if(closed)return;try{socket.setBroadcast(true);}catch{}publish();timer=setInterval(publish,INTERVAL_MS);});
 return Object.freeze({instanceId,list:()=>[...peers.values()].sort((a,b)=>b.lastSeenAt.localeCompare(a.lastSeenAt)),close:()=>{if(closed)return;closed=true;if(timer)clearInterval(timer);try{socket.close();}catch{}}});
}
module.exports={PORT,INTERVAL_MS,PEER_TTL_MS,MAX_PEERS,MAX_SEEN_NONCES,rememberBounded,getBroadcastAddresses,startLanDiscovery};
