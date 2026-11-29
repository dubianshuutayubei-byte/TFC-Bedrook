#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { inflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function readZip(buffer, label) {
  let eocd = -1;
  const min = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= min; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error(label + ": ZIP end record not found");
  const count = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  if (count === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
    throw new Error(label + ": ZIP64 archives are not supported by this verifier");
  }
  if (centralOffset + centralSize > eocd) throw new Error(label + ": invalid central directory bounds");

  const entries = new Map();
  let cursor = centralOffset;
  for (let index = 0; index < count; index++) {
    if (buffer.readUInt32LE(cursor) !== 0x02014b50) throw new Error(label + ": invalid central directory entry");
    const method = buffer.readUInt16LE(cursor + 10);
    const expectedCrc = buffer.readUInt32LE(cursor + 16);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.toString("utf8", cursor + 46, cursor + 46 + nameLength);
    cursor += 46 + nameLength + extraLength + commentLength;
    if (!name || name.startsWith("/") || name.split("/").includes("..")) throw new Error(label + ": unsafe archive path " + name);
    if (entries.has(name)) throw new Error(label + ": duplicate archive path " + name);
    if (buffer.readUInt32LE(localOffset) !== 0x04034b50) throw new Error(label + ": invalid local header for " + name);
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
    if (compressed.length !== compressedSize) throw new Error(label + ": truncated entry " + name);
    let data;
    if (method === 8) data = inflateRawSync(compressed);
    else if (method === 0) data = compressed;
    else throw new Error(label + ": unsupported compression method " + method + " in " + name);
    if (data.length !== uncompressedSize) throw new Error(label + ": size mismatch in " + name);
    if (crc32(data) !== expectedCrc) throw new Error(label + ": CRC mismatch in " + name);
    entries.set(name, data);
  }
  if (cursor !== centralOffset + centralSize) throw new Error(label + ": central directory size mismatch");
  return entries;
}

async function readRequired(file) {
  try { return await fs.readFile(path.join(dist, file)); }
  catch { throw new Error("Missing build output: dist/" + file); }
}

function verifyPack(buffer, label) {
  const entries = readZip(buffer, label);
  const manifestBytes = entries.get("manifest.json");
  if (!manifestBytes) throw new Error(label + ": manifest.json missing");
  const manifest = JSON.parse(manifestBytes.toString("utf8"));
  if (!manifest.header?.uuid || !Array.isArray(manifest.modules) || manifest.modules.length === 0) {
    throw new Error(label + ": invalid Bedrock manifest");
  }
  console.log("✓ " + label + ": " + entries.size + " entries, manifest valid, CRC verified");
}

const behavior = await readRequired("TFC-Bedrook-Behavior.mcpack");
const resources = await readRequired("TFC-Bedrook-Resources.mcpack");
const addon = await readRequired("TFC-Bedrook.mcaddon");
verifyPack(behavior, "Behavior Pack");
verifyPack(resources, "Resource Pack");
const outer = readZip(addon, "MCAddon");
for (const required of ["TFC-Bedrook-Behavior.mcpack", "TFC-Bedrook-Resources.mcpack"]) {
  if (!outer.has(required)) throw new Error("MCAddon missing embedded pack: " + required);
}
verifyPack(outer.get("TFC-Bedrook-Behavior.mcpack"), "Embedded Behavior Pack");
verifyPack(outer.get("TFC-Bedrook-Resources.mcpack"), "Embedded Resource Pack");
console.log("Build integrity verification passed. This still does not replace Minecraft device testing.");
