const JWT_HEADER = {
  "alg": "HS256",
  "typ": "JWT"
};

function base64urlDecode(text) {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

async function verifyToken(token, secret) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;

    // Check the signature before trusting any of the contents
    const key = await crypto.subtle.importKey(
      "raw", enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false, ["verify"]
    );
    const valid = await crypto.subtle.verify(
      "HMAC", key, base64urlDecode(signature), enc.encode(`${header}.${payload}`)
    );
    if (!valid) return null;

    // Check the algorithm
    const dec = new TextDecoder();
    const { alg } = JSON.parse(dec.decode(base64urlDecode(header)));
    if (alg !== "HS256") return null;

    // Check expiry and issuer
    const data = JSON.parse(dec.decode(base64urlDecode(payload)));
    const now = Math.floor(Date.now() / 1000);
    if (typeof data.exp !== "number" || data.exp <= now) return null;
    if (data.iss !== "boo") return null;

    return data;
  } catch {
    return null; // missing or malformed token
  }
}

const enc = new TextEncoder();

async function hmacSha256(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return new Uint8Array(sig);
}

// Accepts a string or a Uint8Array
function base64url(source) {
  const bytes = typeof source === "string" ? enc.encode(source) : source;
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary)
    .replace(/=+$/, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

// Serverside in real projects
async function signToken(data, secret, lifetimeSeconds = 30 * 60) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { ...data, iat: now, exp: now + lifetimeSeconds };

  const unsignedToken =
    base64url(JSON.stringify(JWT_HEADER)) + "." + base64url(JSON.stringify(payload));

  const signature = await hmacSha256(secret, unsignedToken);
  return unsignedToken + "." + base64url(signature);
}

export { signToken, verifyToken };

// const toHex = b => Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
// const toB64 = b => btoa(String.fromCharCode(...b));