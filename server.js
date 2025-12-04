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

// Catch-all proxy route for /proxy and /proxy/*
app.get("/proxy/*", async (req, res) => {
  // Extract the encoded URL from the path
  const encodedUrl = req.params[0]; // after /proxy/
  if (!encodedUrl) return res.status(400).send("Missing URL to proxy");

  let targetUrl;
  try {
    targetUrl = decodeURIComponent(encodedUrl);
  } catch (err) {
    return res.status(400).send("Invalid encoded URL");
  }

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

      // Rewrite all href, src, and action attributes to go through the proxy
      body = body.replace(/(href|src|action)=["']([^"']+)["']/gi, (match, attr, url) => {
        // Skip absolute URLs starting with http/https
        if (/^(https?:)?\/\//i.test(url)) return match;

        let absoluteUrl;
        try {
          absoluteUrl = new URL(url, targetUrl).toString();
        } catch {
          absoluteUrl = url;
        }

        return `${attr}="/proxy/${encodeURIComponent(absoluteUrl)}"`;
      });

      // Inject script to rewrite fetch/XHR requests
      const injector = `
      <script>
        (function(){
          const proxyPrefix = "/proxy/";
          const origin = "${targetUrl}";

          // Override fetch
          const origFetch = window.fetch;
          window.fetch = function(input, init){
            try{
              let url = typeof input === "string" ? input : input.url;
              if(!/^\\s*(https?:|data:|blob:|javascript:)/i.test(url)){
                const abs = new URL(url, origin).toString();
                if(typeof input === "string") return origFetch(proxyPrefix + encodeURIComponent(abs), init);
                else {
                  const newReq = new Request(proxyPrefix + encodeURIComponent(abs), input);
                  return origFetch(newReq, init);
                }
              }
            }catch(e){}
            return origFetch(input, init);
          };

          // Override XHR open
          const XHR = window.XMLHttpRequest;
          const origOpen = XHR.prototype.open;
          XHR.prototype.open = function(method, url){
            try{
              if(!/^\\s*(https?:|data:|blob:|javascript:)/i.test(url)){
                const abs = new URL(url, origin).toString();
                arguments[1] = proxyPrefix + encodeURIComponent(abs);
              }
            }catch(e){}
            return origOpen.apply(this, arguments);
          };
        })();
      </script>
      `;

      body = body.replace("</head>", injector + "</head>");
      res.send(body);
    } else {
      const buffer = await response.buffer();
      res.set("Content-Type", contentType);
      res.send(buffer);
    }
  } catch (err) {
    console.error("Fetch error:", err);
    res.status(500).send("⚠️ Unable to display this website.");
  }
});

// Optional: redirect /proxy?url=... to /proxy/<encoded-url>
app.get("/proxy", (req, res) => {
  const target = req.query.url;
  if (!target) return res.status(400).send("Missing ?url parameter");
  res.redirect("/proxy/" + encodeURIComponent(target));
});

app.listen(PORT, () => {
  console.log(`Proxy running at http://localhost:${PORT}`);
});
