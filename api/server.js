/*
 * Entry file for Hostinger Node.js hosting.
 * The HTTP server starts listening immediately (Hostinger requires listen()
 * within 3 seconds); the MongoDB connection is made in the background and
 * retried until it succeeds. Until then requests get 503 with a clear message.
 * The API itself lives in app.js.
 */
"use strict";

const http = require("http");
const { MongoClient } = require("mongodb");
const bcrypt = require("bcryptjs");
const { createApp, seed, configFromEnv } = require("./app");

const hashPassword = (pw) => bcrypt.hash(pw, 10);
const checkPassword = async (pw, hash) => {
  try {
    return await bcrypt.compare(pw, String(hash || ""));
  } catch (e) {
    return false;
  }
};

const config = configFromEnv(process.env);
let handler = null;
let lastError = "Sedang menyambung ke database";

function unavailable(req, res) {
  const origin = req.headers.origin;
  const headers = { "Content-Type": "application/json; charset=utf-8", "Retry-After": "10" };
  if (origin) Object.assign(headers, { "Access-Control-Allow-Origin": origin, Vary: "Origin" });
  res.writeHead(503, headers);
  res.end(JSON.stringify({ detail: "Database belum tersambung", reason: lastError }));
}

const port = Number(process.env.PORT) || 3000;
http
  .createServer((req, res) => (handler ? handler(req, res) : unavailable(req, res)))
  .listen(port, () => console.log(`huniaja-api listening on ${port}`));

async function connect() {
  if (!process.env.MONGO_URL) {
    lastError = "MONGO_URL belum diisi";
    console.error(lastError);
    return;
  }
  try {
    const client = new MongoClient(process.env.MONGO_URL, { serverSelectionTimeoutMS: 15000 });
    await client.connect();
    const db = client.db(process.env.DB_NAME || "huniaja");
    await db.command({ ping: 1 });
    handler = createApp({ db, client, hashPassword, checkPassword, config });
    console.log("MongoDB connected");
    seed(db, { hashPassword, checkPassword, config, fetchImpl: globalThis.fetch }).catch((e) =>
      console.error("[seed] failed:", e)
    );
  } catch (e) {
    // Never log the connection string itself.
    lastError = /auth/i.test(e.message)
      ? "Login ke database gagal (cek user/password di MONGO_URL)"
      : "Tidak bisa menyambung ke database";
    console.error("MongoDB connection failed:", e.name, e.message.replace(/mongodb(\+srv)?:\/\/[^\s]+/g, "<url>"));
    setTimeout(connect, 15000);
  }
}

connect();
