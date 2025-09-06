const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
// Use Render/Heroku PORT if available, fallback to 5000 for local dev
const PORT = process.env.PORT || 5000;

// Enable CORS
app.use(cors());
app.use(express.json());

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Serve uploaded files statically
app.use("/uploads", express.static(uploadDir));

// Multer storage configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    cb(null, file.originalname);
  },
});
const upload = multer({ storage });

// Map to store code → { filename, expireTime }
const fileMap = new Map();

// ------------------ ROUTES ------------------

// Upload file
app.post("/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ msg: "No file uploaded" });

  // Generate 6-digit code
  const code = Math.floor(100000 + Math.random() * 900000).toString();

  // Expiration: 30 seconds
  const expireTime = Date.now() + 30 * 1000;

  // Save mapping
  fileMap.set(code, { filename: req.file.originalname, expireTime });

  // Auto-delete after 30 sec
  setTimeout(() => {
    fileMap.delete(code);
  }, 30 * 1000);

  res.json({
    msg: "File uploaded successfully",
    code,
  });
});

// Download file by code
app.get("/download/:code", (req, res) => {
  const code = req.params.code;
  const data = fileMap.get(code);

  if (!data) return res.status(404).json({ msg: "Code expired or file not found" });

  // Double-check expiration
  if (Date.now() > data.expireTime) {
    fileMap.delete(code);
    return res.status(404).json({ msg: "Code expired" });
  }

  const filepath = path.join(__dirname, "uploads", data.filename);
  if (!fs.existsSync(filepath)) return res.status(404).json({ msg: "File not found" });

  res.download(filepath);
});

// Default route
app.get("/", (req, res) => {
  res.send("File Transfer Server is running!");
});

// Start server
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});
