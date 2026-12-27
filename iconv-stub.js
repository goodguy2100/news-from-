// Minimal iconv-lite shim for Cloudflare Workers (iconv-lite's stream loading breaks nodejs_compat).
function toBuf(buf) { return Buffer.isBuffer(buf) ? buf : Buffer.from(buf == null ? '' : String(buf), 'utf8'); }
module.exports = {
  decode: function (buf) { return toBuf(buf).toString('utf8'); },
  encode: function (str) { return Buffer.from(String(str == null ? '' : str), 'utf8'); },
  encodingExists: function () { return true; },
  getEncoder: function () { return function (s) { return Buffer.from(String(s), 'utf8'); }; },
  getDecoder: function () { return function (b) { return toBuf(b).toString('utf8'); }; },
};
