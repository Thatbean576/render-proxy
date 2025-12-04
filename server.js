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

// Proxy route with HTML rewriting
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

    // Remove iframe-blocking headers
    res.set("Content-Security-Policy", "");
    res.set("X-Frame-Options", "");

    if (contentType.includes("text/html")) {
      let body = await response.text();

      // Rewrite all links, forms, and src attributes to go through the proxy
      body = body.replace(/(href|src|action)=["']([^"']+)["']/gi, (match, attr, url) => {
        // Ignore absolute URLs starting with http(s)
        if (/^(https?:)?\/\//i.test(url)) {
          return match; // leave absolute URLs as is
        }

        // Convert relative URLs to absolute using targetUrl
        let absoluteUrl;
        try {
          absoluteUrl = new URL(url, targetUrl).toString();
        } catch {
          absoluteUrl = url;
        }

        return `${attr}="/proxy?url=${encodeURIComponent(absoluteUrl)}"`;
      });

      res.send(body);
    } else {
      // Non-HTML assets (images, JS, CSS)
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
  console.log(`Mini arcade proxy running at http://localhost:${PORT}`);
});
