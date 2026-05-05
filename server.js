\
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
const { nanoid } = require("nanoid");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_change_me";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@flikzo.fr";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const PUBLIC_URL = process.env.PUBLIC_URL || `http://localhost:${PORT}`;

const DATA_DIR = path.join(__dirname, "data");
const UPLOAD_DIR = path.join(__dirname, "uploads");
const DB_FILE = path.join(DATA_DIR, "db.json");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function defaultDb() {
  return {
    users: [],
    movies: [
      {
        id: "from",
        title: "From",
        type: "Série",
        year: "2022",
        genre: "Horreur",
        poster: "https://via.placeholder.com/500x750/15151a/ffffff?text=FROM",
        bg: "https://image.tmdb.org/t/p/original/uQUHCqxHsG9blvtCoL7vluMG9Jp.jpg",
        desc: "Une ville cauchemardesque piège tous ceux qui y entrent.",
        player: "",
        videoUrl: "",
        episodes: 10
      }
    ],
    requests: []
  };
}

function readDb() {
  if (!fs.existsSync(DB_FILE)) {
    const db = defaultDb();
    writeDb(db);
    return db;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function makeToken(user) {
  return jwt.sign({ email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "7d" });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "Non connecté" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Token invalide" });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin seulement" });
  }
  next();
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 1024 * 1024 * 1024 * 2 }, // 2 GB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("video/")) return cb(new Error("Seulement les vidéos"));
    cb(null, true);
  }
});

app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use("/uploads", express.static(UPLOAD_DIR));

app.get("/", (req, res) => {
  res.json({ ok: true, name: "Flikzo Backend" });
});

app.post("/api/auth/register", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Email et mot de passe requis" });

  const db = readDb();
  if (db.users.some(u => u.email === email)) return res.status(409).json({ error: "Compte déjà existant" });

  const user = {
    email,
    passwordHash: await bcrypt.hash(password, 10),
    role: email === ADMIN_EMAIL ? "admin" : "user"
  };
  db.users.push(user);
  writeDb(db);

  res.json({ token: makeToken(user), user: { email: user.email, role: user.role } });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;

  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    const admin = { email, role: "admin" };
    return res.json({ token: makeToken(admin), user: admin });
  }

  const db = readDb();
  const user = db.users.find(u => u.email === email);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: "Identifiants incorrects" });
  }

  res.json({ token: makeToken(user), user: { email: user.email, role: user.role } });
});

app.get("/api/movies", (req, res) => {
  const db = readDb();
  res.json(db.movies);
});

app.post("/api/movies", requireAuth, requireAdmin, upload.single("video"), (req, res) => {
  const db = readDb();
  const id = nanoid(10);

  const videoUrl = req.file ? `${PUBLIC_URL}/uploads/${req.file.filename}` : "";
  const movie = {
    id,
    title: req.body.title || "Sans titre",
    type: req.body.type || "Film",
    year: req.body.year || "2024",
    genre: req.body.genre || "Film",
    poster: req.body.poster || `https://via.placeholder.com/500x750/15151a/ffffff?text=${encodeURIComponent(req.body.title || "Film")}`,
    bg: req.body.bg || req.body.poster || "",
    desc: req.body.desc || "Description à ajouter.",
    player: req.body.player || "",
    videoUrl,
    episodes: req.body.type === "Série" ? Number(req.body.episodes || 8) : undefined
  };

  db.movies.push(movie);
  writeDb(db);
  res.json(movie);
});

app.delete("/api/movies/:id", requireAuth, requireAdmin, (req, res) => {
  const db = readDb();
  const before = db.movies.length;
  db.movies = db.movies.filter(m => m.id !== req.params.id);
  writeDb(db);
  res.json({ deleted: before !== db.movies.length });
});

app.get("/api/requests", requireAuth, requireAdmin, (req, res) => {
  res.json(readDb().requests);
});

app.post("/api/requests", (req, res) => {
  const db = readDb();
  const request = {
    id: nanoid(10),
    title: req.body.title || "",
    type: req.body.type || "Film",
    message: req.body.message || "",
    date: new Date().toISOString()
  };
  db.requests.push(request);
  writeDb(db);
  res.json(request);
});

app.delete("/api/requests/:id", requireAuth, requireAdmin, (req, res) => {
  const db = readDb();
  db.requests = db.requests.filter(r => r.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Flikzo backend lancé sur ${PUBLIC_URL}`);
});
