const { createServer } = require("node:https");
const { parse } = require("node:url");
const next = require("next");
const fs = require("node:fs");
const path = require("node:path");

const dev = process.env.NODE_ENV !== "production";
const app = next({ dev });
const handle = app.getRequestHandler();

const certsPath = path.join(__dirname, "certificates");
const httpsOptions = {
  key: fs.readFileSync(path.join(certsPath, "bloxswaps.com-key.pem")),
  cert: fs.readFileSync(path.join(certsPath, "bloxswaps.com.pem")),
};

app.prepare().then(() => {
  const port = 443;

  createServer(httpsOptions, (req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  }).listen(port, (err) => {
    if (err) throw err;
    console.log(`> Ready on https://localhost:${port}`);
  });
});
