import { createRequire } from "module";

const require = createRequire(import.meta.url);
const bufferModule = require("buffer");

// Node.js 26 removed buffer.SlowBuffer, which buffer-equal-constant-time (used by jsonwebtoken) reads at import time.
if (!bufferModule.SlowBuffer) {
  bufferModule.SlowBuffer = bufferModule.Buffer;
}
