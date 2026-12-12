"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const crypto=require("node:crypto");
const {createDiscoveryPacket,parseDiscoveryPacket}=require("../domain/lan-discovery");
const {getBroadcastAddresses}=require("../desktop/lan-discovery");
test("LAN discovery packets contain only bounded non-sensitive device hints",()=>{
 const id=crypto.randomUUID(),now=Date.now(),packet=createDiscoveryPacket(id,"PAMS Office",now);
 const peer=parseDiscoveryPacket(packet,"192.168.1.20",crypto.randomUUID(),now);
 assert.equal(peer.instanceId,id);assert.equal(peer.deviceName,"PAMS Office");assert.equal(peer.address,"192.168.1.20");assert.equal(peer.verified,false);
 assert.equal(packet.length<1024,true);
});
test("LAN discovery rejects self, malformed, stale, replay-shaped and unknown fields",()=>{
 const id=crypto.randomUUID(),now=Date.now(),packet=createDiscoveryPacket(id,"PAMS",now);
 assert.throws(()=>parseDiscoveryPacket(packet,"192.168.1.1",id,now),/INVALID_DISCOVERY_INSTANCE/);
 assert.throws(()=>parseDiscoveryPacket(packet,"192.168.1.1",crypto.randomUUID(),now+60000),/STALE_DISCOVERY_PACKET/);
 assert.throws(()=>parseDiscoveryPacket(Buffer.from('{"protocol":"PAMS_LAN_DISCOVERY","version":1,"unexpected":true}'),"192.168.1.1",crypto.randomUUID(),now),/INVALID_DISCOVERY_FIELDS/);
 assert.throws(()=>createDiscoveryPacket(id,"x".repeat(81),now),/INVALID_DISCOVERY_IDENTITY/);
 assert.throws(()=>createDiscoveryPacket("not-a-uuid","PAMS",now),/INVALID_DISCOVERY_IDENTITY/);
});
test("network broadcast address enumeration returns valid IPv4 destinations",()=>{
 const addresses=getBroadcastAddresses();assert.ok(addresses.includes("255.255.255.255"));
 assert.ok(addresses.every(x=>/^\d{1,3}(\.\d{1,3}){3}$/.test(x)));
});

test("LAN discovery caches remain bounded under a burst of distinct peer identities and nonces",()=>{\n const {rememberBounded,MAX_PEERS,MAX_SEEN_NONCES}=require("../desktop/lan-discovery");\n const peers=new Map(),nonces=new Map();\n for(let i=0;i<MAX_PEERS+25;i++)rememberBounded(peers,"peer-"+i,{id:i},MAX_PEERS);\n for(let i=0;i<MAX_SEEN_NONCES+100;i++)rememberBounded(nonces,"nonce-"+i,i,MAX_SEEN_NONCES);\n assert.equal(peers.size,MAX_PEERS);assert.equal(nonces.size,MAX_SEEN_NONCES);\n assert.equal(peers.has("peer-0"),false);assert.equal(peers.has("peer-"+(MAX_PEERS+24)),true);\n assert.equal(nonces.has("nonce-0"),false);assert.equal(nonces.has("nonce-"+(MAX_SEEN_NONCES+99)),true);\n});\n