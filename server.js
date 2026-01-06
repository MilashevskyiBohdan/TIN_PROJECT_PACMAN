const express = require("express");
const bodyParser = require("body-parser");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const app = express();
const PORT = 3000;

app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "public")));

const db = new sqlite3.Database("./highscores.db", (err) => {
    if (err) return console.error("DB error:", err.message);
    console.log("Connected to SQLite database.");
});

db.run(`
  CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    score INTEGER NOT NULL
  )
`);

app.get("/api/highscores", (req, res) => {
    db.all(
        "SELECT name, score FROM scores ORDER BY score DESC LIMIT 10",
        [],
        (err, rows) => {
            if (err) {
                console.error("DB error:", err);
                return res.status(500).json([]);
            }
            res.json(rows);
        }
    );
});

app.post("/api/highscores", (req, res) => {
    let { name, score } = req.body;

    if (typeof name !== "string") {
        return res.status(400).json({ error: "Name must be string" });
    }

    name = name.trim();

    if (name.length < 1 || name.length > 12) {
        return res.status(400).json({ error: "Invalid name length" });
    }

    if (!Number.isInteger(score) || score < 0 || score > 1_000_000) {
        return res.status(400).json({ error: "Invalid score" });
    }

    db.run(
        "INSERT INTO scores (name, score) VALUES (?, ?)",
        [name, score],
        function (err) {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: "DB error" });
            }
            res.json({ success: true });
        }
    );
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
