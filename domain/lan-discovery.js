"use strict";
const crypto=require("node:crypto");
const DISCOVERY_VERSION=1;
const MAX_PACKET_BYTES=1024;
const MAX_CLOCK_SKEW_MS=30_000;
function createDiscoveryPacket(instanceId,deviceName,now=Date.now()){
 if(typeof instanceId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(instanceId)||!deviceName||typeof deviceName!=="string"||deviceName.length>80)throw new Error("INVALID_DISCOVERY_IDENTITY");
 const packet={protocol:"PAMS_LAN_DISCOVERY",version:DISCOVERY_VERSION,instanceId,deviceName,createdAt:new Date(now).toISOString(),nonce:crypto.randomBytes(12).toString("hex")};
 const data=Buffer.from(JSON.stringify(packet),"utf8");if(data.length>MAX_PACKET_BYTES)throw new Error("DISCOVERY_PACKET_TOO_LARGE");return data;
}
function parseDiscoveryPacket(buffer,remoteAddress,ownInstanceId,now=Date.now()){
 if(!Buffer.isBuffer(buffer)||buffer.length>MAX_PACKET_BYTES||typeof remoteAddress!=="string"||remoteAddress.length>64)throw new Error("INVALID_DISCOVERY_PACKET");
 let packet;try{packet=JSON.parse(buffer.toString("utf8"));}catch{throw new Error("INVALID_DISCOVERY_JSON");}
 if(!packet||typeof packet!=="object"||Array.isArray(packet)||Object.keys(packet).sort().join(",")!=="createdAt,deviceName,instanceId,nonce,protocol,version")throw new Error("INVALID_DISCOVERY_FIELDS");
 if(packet.protocol!=="PAMS_LAN_DISCOVERY"||packet.version!==DISCOVERY_VERSION)throw new Error("UNSUPPORTED_DISCOVERY_VERSION");
 if(typeof packet.instanceId!=="string"||!/^[0-9a-f-]{36}$/i.test(packet.instanceId)||packet.instanceId===ownInstanceId)throw new Error("INVALID_DISCOVERY_INSTANCE");
 if(typeof packet.deviceName!=="string"||!packet.deviceName.trim()||packet.deviceName.length>80)throw new Error("INVALID_DISCOVERY_NAME");
 if(typeof packet.nonce!=="string"||!/^[a-f0-9]{24}$/.test(packet.nonce))throw new Error("INVALID_DISCOVERY_NONCE");
 const stamp=Date.parse(packet.createdAt);if(!Number.isFinite(stamp)||Math.abs(now-stamp)>MAX_CLOCK_SKEW_MS)throw new Error("STALE_DISCOVERY_PACKET");
 return Object.freeze({instanceId:packet.instanceId,deviceName:packet.deviceName,address:remoteAddress,lastSeenAt:new Date(now).toISOString(),verified:false});
}
module.exports={DISCOVERY_VERSION,MAX_PACKET_BYTES,createDiscoveryPacket,parseDiscoveryPacket};
