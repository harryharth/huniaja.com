#!/usr/bin/env node
/*
 * Reads a backup made by Admin > Kesehatan sistem > Unduh cadangan (huniaja-cadangan-*.ndjson.gz).
 *
 *   node tools/restore-backup.js <file> --check
 *       Only reads the file: checks the header and end marker and lists document counts.
 *       Needs nothing else. Use it right after downloading to know the file is whole.
 *
 *   MONGO_URL=... DB_NAME=... node tools/restore-backup.js <file> --restore [--force]
 *       Writes every document into that database (needs `npm install` for the mongodb driver).
 *       Refuses a database that already has users unless --force, so it is not run against
 *       production by mistake. Meant for staging or for a fresh database after a loss.
 *       Passwords, sessions and tokens are not in a backup: after a restore, users sign in
 *       again or reset their password, and the admin account comes from ADMIN_PASSWORD.
 */
"use strict";
const fs = require("fs");
const zlib = require("zlib");
const readline = require("readline");

function fromExt(v, ObjectId) {
  if (v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map((x) => fromExt(x, ObjectId));
  const keys = Object.keys(v);
  if (keys.length === 1) {
    if (keys[0] === "$date") return new Date(v.$date);
    if (keys[0] === "$binary") return Buffer.from(v.$binary, "base64");
    if (keys[0] === "$oid") return ObjectId ? new ObjectId(v.$oid) : v.$oid;
    if (keys[0] === "$value") return v.$value;
  }
  const o = {};
  for (const k of keys) o[k] = fromExt(v[k], ObjectId);
  return o;
}

async function* lines(file) {
  const rl = readline.createInterface({ input: fs.createReadStream(file).pipe(zlib.createGunzip()), crlfDelay: Infinity });
  for await (const l of rl) if (l.trim()) yield JSON.parse(l);
}

async function check(file) {
  let head = null, tail = null;
  const counts = {};
  for await (const row of lines(file)) {
    if (!head) { head = row; continue; }
    if (row.end) { tail = row; continue; }
    counts[row.c] = (counts[row.c] || 0) + 1;
  }
  if (!head || head.huniaja_backup !== 1) throw new Error("Bukan berkas cadangan Huniaja");
  if (!tail) throw new Error("Berkas terpotong: penanda akhir tidak ada. Unduh ulang.");
  for (const [c, n] of Object.entries(tail.counts)) {
    if ((counts[c] || 0) !== n) throw new Error(`Jumlah ${c} tidak cocok: ${counts[c] || 0} dari ${n}`);
  }
  return { head, counts };
}

async function restore(file, force) {
  const { MongoClient, ObjectId } = require("mongodb");
  if (!process.env.MONGO_URL) throw new Error("MONGO_URL belum diisi");
  await check(file);
  const client = new MongoClient(process.env.MONGO_URL);
  await client.connect();
  try {
    const db = client.db(process.env.DB_NAME || "huniaja");
    if (!force && (await db.collection("users").countDocuments({})) > 0) {
      throw new Error("Database tujuan sudah berisi pengguna. Pakai --force hanya bila Anda yakin (misalnya staging).");
    }
    const batch = {};
    const flush = async (c) => {
      if (batch[c] && batch[c].length) await db.collection(c).insertMany(batch[c], { ordered: false });
      batch[c] = [];
    };
    let first = true;
    for await (const row of lines(file)) {
      if (first) { first = false; continue; }
      if (row.end) break;
      (batch[row.c] = batch[row.c] || []).push(fromExt(row.d, ObjectId));
      if (batch[row.c].length >= 500) await flush(row.c);
    }
    for (const c of Object.keys(batch)) await flush(c);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  const [file, mode, flag] = process.argv.slice(2);
  const run = mode === "--restore" ? restore(file, flag === "--force") : check(file);
  run.then((out) => {
    if (out && out.counts) {
      console.log(`Cadangan utuh. Dibuat ${out.head.created_at} oleh ${out.head.created_by}.`);
      for (const [c, n] of Object.entries(out.counts)) console.log(`  ${c}: ${n}`);
    } else console.log("Pemulihan selesai.");
  }).catch((e) => { console.error("GAGAL: " + e.message); process.exit(1); });
}

module.exports = { fromExt, check };
