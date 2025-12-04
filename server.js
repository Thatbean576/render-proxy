const express = require("express");
const fetch = require("node-fetch"); // v2
const cors = require("cors");
const morgan = require("morgan");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(morgan("tiny"));
app.use(express.static(path.join(__dirname, "public")));

app.get("/proxy", async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl) return res.status(400).send("Missing ?url= parameter");

  console.log("Fetching URL:", targetUrl);

  try {
    const response = await fetch(targetUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
      }
    });

    const contentType = response.headers.get("content-type") || "";

    // Strip iframe-blocking headers
    res.set("Content-Security-Policy", "");
    res.set("X-Frame-Options", "");

    if (contentType.includes("text/html")) {
      const body = await response.text();
      res.send(body);
    } else {
      // Stream other assets (images, scripts, etc.)
      const buffer = await response.buffer();
      res.set("Content-Type", contentType);
      res.send(buffer);
    }
  } catch (err) {
    console.error("Fetch error:", err);
    res.status(500).send("⚠️ Unable to display this website.");
  }
});

app.listen(PORT, () => {
  console.log(`Game proxy running at http://localhost:${PORT}`);
});
