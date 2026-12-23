const fs = require("node:fs"),
  file = "build/sw.js";
fs.writeFileSync(
  file,
  fs.readFileSync(file, "utf8").replace("BUILD_ID", Date.now().toString()),
);
