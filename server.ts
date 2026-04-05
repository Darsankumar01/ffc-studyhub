import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import Database from "better-sqlite3";
import multer from "multer";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import cors from "cors";

const JWT_SECRET = "ffc-studyhub-secret-key-2026";
const PORT = 3000;

// Initialize Database
const db = new Database("studyhub.db");
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    email TEXT UNIQUE,
    password TEXT,
    role TEXT DEFAULT 'user',
    profile_image TEXT DEFAULT NULL
  );

  CREATE TABLE IF NOT EXISTS profiles (
    user_id INTEGER PRIMARY KEY,
    full_name TEXT DEFAULT NULL,
    bio TEXT DEFAULT NULL,
    headline TEXT DEFAULT NULL,
    skills TEXT DEFAULT NULL,
    education TEXT DEFAULT NULL,
    experience TEXT DEFAULT NULL,
    interests TEXT DEFAULT NULL,
    goals TEXT DEFAULT NULL,
    linkedin TEXT DEFAULT NULL,
    github TEXT DEFAULT NULL,
    portfolio TEXT DEFAULT NULL,
    background_image TEXT DEFAULT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    category TEXT,
    filename TEXT,
    upload_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    user_id INTEGER,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    category TEXT,
    filename TEXT,
    upload_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    user_id INTEGER,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS bookmarks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    content_id INTEGER,
    type TEXT, -- 'note' or 'video'
    UNIQUE(user_id, content_id, type),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    content_id INTEGER,
    type TEXT,
    progress_percentage INTEGER DEFAULT 0,
    last_viewed DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, content_id, type),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

// Migration: Add role column if it doesn't exist
try {
  db.prepare("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user'").run();
} catch (err) {
  // Column likely already exists
}

// Migration: Add profile_image column if it doesn't exist
try {
  db.prepare("ALTER TABLE users ADD COLUMN profile_image TEXT DEFAULT NULL").run();
} catch (err) {
  // Column likely already exists
}

try {
  db.prepare("ALTER TABLE progress ADD COLUMN last_viewed DATETIME DEFAULT CURRENT_TIMESTAMP").run();
} catch (err) {
  // Column likely already exists
}

try {
  db.prepare("ALTER TABLE profiles ADD COLUMN background_image TEXT DEFAULT NULL").run();
} catch (err) {
  // Column likely already exists
}

// Ensure upload directories exist
const uploadsDir = path.join(process.cwd(), "uploads");
const notesDir = path.join(uploadsDir, "notes");
const videosDir = path.join(uploadsDir, "videos");
const profilesDir = path.join(uploadsDir, "profiles");

if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);
if (!fs.existsSync(notesDir)) fs.mkdirSync(notesDir);
if (!fs.existsSync(videosDir)) fs.mkdirSync(videosDir);
if (!fs.existsSync(profilesDir)) fs.mkdirSync(profilesDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === "note") cb(null, notesDir);
    else if (file.fieldname === "video") cb(null, videosDir);
    else if (file.fieldname === "profile") cb(null, profilesDir);
    else if (file.fieldname === "background") cb(null, profilesDir);
    else cb(new Error("Invalid field name"), "");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ 
  storage,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit
});

async function startServer() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "100mb" }));
  app.use(express.urlencoded({ limit: "100mb", extended: true }));

  // Security headers to allow framing for previews
  app.use((req, res, next) => {
    res.setHeader("Content-Security-Policy", "frame-ancestors 'self' *;");
    // Remove X-Frame-Options to allow CSP frame-ancestors to take precedence
    next();
  });

  app.use("/uploads", express.static(uploadsDir));

  // Auth Middleware
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];
    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.sendStatus(403);
      req.user = user;
      next();
    });
  };

  const isAdmin = (req: any, res: any, next: any) => {
    if (req.user && req.user.role === "admin") {
      next();
    } else {
      res.status(403).json({ error: "Unauthorized access" });
    }
  };

  // Auth Routes
  app.post("/api/register", async (req, res) => {
    const { username, email, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    // Default admin for the provided email
    const role = email === "darsankumarnaik007@gmail.com" ? "admin" : "user";
    try {
      const stmt = db.prepare("INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)");
      const result = stmt.run(username, email, hashedPassword, role);
      res.json({ id: result.lastInsertRowid });
    } catch (err: any) {
      res.status(400).json({ error: "User already exists" });
    }
  });

  app.post("/api/login", async (req, res) => {
    const { email, password } = req.body;
    const user: any = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET);
    res.json({ token, user: { id: user.id, username: user.username, email: user.email, profile_image: user.profile_image, role: user.role } });
  });

  // Profile Routes
  app.get("/api/get-profile", authenticateToken, (req: any, res) => {
    try {
      let profile = db.prepare("SELECT * FROM profiles WHERE user_id = ?").get(req.user.id) as any;
      if (!profile) {
        db.prepare("INSERT INTO profiles (user_id) VALUES (?)").run(req.user.id);
        profile = db.prepare("SELECT * FROM profiles WHERE user_id = ?").get(req.user.id);
      }
      res.json(profile);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  app.post("/api/update-profile", authenticateToken, upload.fields([{ name: 'profile', maxCount: 1 }, { name: 'background', maxCount: 1 }]), (req: any, res) => {
    const { 
      username, 
      full_name, 
      bio, 
      headline, 
      skills, 
      education, 
      experience, 
      interests, 
      goals, 
      linkedin, 
      github, 
      portfolio 
    } = req.body;
    const userId = req.user.id;
    const files = req.files as any;

    try {
      if (username) {
        db.prepare("UPDATE users SET username = ? WHERE id = ?").run(username, userId);
      }

      if (files && files['profile']) {
        db.prepare("UPDATE users SET profile_image = ? WHERE id = ?").run(files['profile'][0].filename, userId);
      }

      let backgroundImage = null;
      if (files && files['background']) {
        backgroundImage = files['background'][0].filename;
      }

      // Update profiles table
      if (backgroundImage) {
        db.prepare(`
          UPDATE profiles SET 
            full_name = ?, bio = ?, headline = ?, skills = ?, 
            education = ?, experience = ?, interests = ?, 
            goals = ?, linkedin = ?, github = ?, portfolio = ?,
            background_image = ?
          WHERE user_id = ?
        `).run(
          full_name || null, bio || null, headline || null, skills || null,
          education || null, experience || null, interests || null,
          goals || null, linkedin || null, github || null, portfolio || null,
          backgroundImage,
          userId
        );
      } else {
        db.prepare(`
          UPDATE profiles SET 
            full_name = ?, bio = ?, headline = ?, skills = ?, 
            education = ?, experience = ?, interests = ?, 
            goals = ?, linkedin = ?, github = ?, portfolio = ?
          WHERE user_id = ?
        `).run(
          full_name || null, bio || null, headline || null, skills || null,
          education || null, experience || null, interests || null,
          goals || null, linkedin || null, github || null, portfolio || null,
          userId
        );
      }

      const updatedUser = db.prepare("SELECT id, username, email, profile_image, role FROM users WHERE id = ?").get(userId);
      res.json(updatedUser);
    } catch (err) {
      console.error("Profile update error:", err);
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  // Notes Routes
  app.post("/api/upload-note", authenticateToken, isAdmin, upload.single("note"), (req: any, res) => {
    const { title, category } = req.body;
    const filename = req.file.filename;
    const stmt = db.prepare("INSERT INTO notes (title, category, filename, user_id) VALUES (?, ?, ?, ?)");
    stmt.run(title, category, filename, req.user.id);
    res.json({ success: true });
  });

  app.get("/api/get-notes", authenticateToken, (req: any, res) => {
    const notes = db.prepare(`
      SELECT n.*, b.id as is_bookmarked 
      FROM notes n 
      LEFT JOIN bookmarks b ON n.id = b.content_id AND b.type = 'note' AND b.user_id = ?
      ORDER BY n.upload_date DESC
    `).all(req.user.id);
    res.json(notes);
  });

  // Videos Routes
  app.post("/api/upload-video", authenticateToken, isAdmin, upload.single("video"), (req: any, res) => {
    const { title, category } = req.body;
    const filename = req.file.filename;
    const stmt = db.prepare("INSERT INTO videos (title, category, filename, user_id) VALUES (?, ?, ?, ?)");
    stmt.run(title, category, filename, req.user.id);
    res.json({ success: true });
  });

  app.get("/api/get-videos", authenticateToken, (req: any, res) => {
    const videos = db.prepare(`
      SELECT v.*, b.id as is_bookmarked, p.progress_percentage
      FROM videos v 
      LEFT JOIN bookmarks b ON v.id = b.content_id AND b.type = 'video' AND b.user_id = ?
      LEFT JOIN progress p ON v.id = p.content_id AND p.type = 'video' AND p.user_id = ?
      ORDER BY v.upload_date DESC
    `).all(req.user.id, req.user.id);
    res.json(videos);
  });

  // Bookmark Routes
  app.post("/api/bookmark", authenticateToken, (req: any, res) => {
    const { content_id, type } = req.body;
    try {
      const existing = db.prepare("SELECT id FROM bookmarks WHERE user_id = ? AND content_id = ? AND type = ?").get(req.user.id, content_id, type);
      if (existing) {
        db.prepare("DELETE FROM bookmarks WHERE user_id = ? AND content_id = ? AND type = ?").run(req.user.id, content_id, type);
        res.json({ bookmarked: false });
      } else {
        db.prepare("INSERT INTO bookmarks (user_id, content_id, type) VALUES (?, ?, ?)").run(req.user.id, content_id, type);
        res.json({ bookmarked: true });
      }
    } catch (err) {
      res.status(400).json({ error: "Operation failed" });
    }
  });

  app.get("/api/get-bookmarks", authenticateToken, (req: any, res) => {
    const notes = db.prepare(`
      SELECT n.*, 1 as is_bookmarked 
      FROM notes n 
      JOIN bookmarks b ON n.id = b.content_id AND b.type = 'note'
      WHERE b.user_id = ?
    `).all(req.user.id);
    
    const videos = db.prepare(`
      SELECT v.*, 1 as is_bookmarked, p.progress_percentage
      FROM videos v 
      JOIN bookmarks b ON v.id = b.content_id AND b.type = 'video'
      LEFT JOIN progress p ON v.id = p.content_id AND p.type = 'video' AND p.user_id = ?
      WHERE b.user_id = ?
    `).all(req.user.id, req.user.id);
    
    res.json({ notes, videos });
  });

  // Progress Routes
  app.post("/api/update-progress", authenticateToken, (req: any, res) => {
    const { content_id, type, progress_percentage } = req.body;
    db.prepare(`
      INSERT INTO progress (user_id, content_id, type, progress_percentage, last_viewed)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id, content_id, type) DO UPDATE SET
      progress_percentage = MAX(progress_percentage, EXCLUDED.progress_percentage),
      last_viewed = CURRENT_TIMESTAMP
    `).run(req.user.id, content_id, type, progress_percentage);
    res.json({ success: true });
  });

  app.get("/api/recent-activity", authenticateToken, (req: any, res) => {
    const recent = db.prepare(`
      SELECT p.*, 
             CASE WHEN p.type = 'note' THEN n.title ELSE v.title END as title,
             CASE WHEN p.type = 'note' THEN n.category ELSE v.category END as category
      FROM progress p
      LEFT JOIN notes n ON p.content_id = n.id AND p.type = 'note'
      LEFT JOIN videos v ON p.content_id = v.id AND p.type = 'video'
      WHERE p.user_id = ?
      ORDER BY p.last_viewed DESC
      LIMIT 5
    `).all(req.user.id);
    res.json(recent);
  });

  // Stats Route
  app.get("/api/stats", authenticateToken, (req: any, res) => {
    const notesCount: any = db.prepare("SELECT COUNT(*) as count FROM notes").get();
    const videosCount: any = db.prepare("SELECT COUNT(*) as count FROM videos").get();
    const bookmarksCount: any = db.prepare("SELECT COUNT(*) as count FROM bookmarks WHERE user_id = ?").get(req.user.id);
    res.json({ notes: notesCount.count, videos: videosCount.count, bookmarks: bookmarksCount.count });
  });

  // Admin Routes
  app.get("/api/admin/stats", authenticateToken, isAdmin, (req: any, res) => {
    const totalUsers: any = db.prepare("SELECT COUNT(*) as count FROM users").get();
    const totalNotes: any = db.prepare("SELECT COUNT(*) as count FROM notes").get();
    const totalVideos: any = db.prepare("SELECT COUNT(*) as count FROM videos").get();
    const totalBookmarks: any = db.prepare("SELECT COUNT(*) as count FROM bookmarks").get();
    
    res.json({
      users: totalUsers.count,
      notes: totalNotes.count,
      videos: totalVideos.count,
      bookmarks: totalBookmarks.count
    });
  });

  app.delete("/api/admin/content/:type/:id", authenticateToken, isAdmin, (req: any, res) => {
    const { type, id } = req.params;
    try {
      if (type === "note") {
        db.prepare("DELETE FROM notes WHERE id = ?").run(id);
        db.prepare("DELETE FROM bookmarks WHERE content_id = ? AND type = 'note'").run(id);
        db.prepare("DELETE FROM progress WHERE content_id = ? AND type = 'note'").run(id);
      } else if (type === "video") {
        db.prepare("DELETE FROM videos WHERE id = ?").run(id);
        db.prepare("DELETE FROM bookmarks WHERE content_id = ? AND type = 'video'").run(id);
        db.prepare("DELETE FROM progress WHERE content_id = ? AND type = 'video'").run(id);
      }
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ error: "Deletion failed" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
