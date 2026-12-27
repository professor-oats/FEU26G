import { signToken, verifyToken } from "./jwt.js";

const LIFETIME = 30 * 60; // seconds

async function loadSecret() {
  const res = await fetch("./dontlook.txt");
  if (!res.ok) throw new Error(`Could not load dontlook.txt (${res.status})`);
  const secret = (await res.text()).trim();
  if (!secret) throw new Error("dontlook.txt is empty");
  return secret;
}

const SALAISUUS = await loadSecret();

export async function startSession(content) {
  const jwt = await signToken(content, SALAISUUS, LIFETIME);
  document.cookie = `authToken=${jwt}; Path=/; Max-Age=${LIFETIME}; SameSite=Lax`;
}

export async function getUser() {
  const cookie = document.cookie.split("; ").find((c) => c.startsWith("authToken="));
  return cookie ? verifyToken(cookie.slice("authToken=".length), SALAISUUS) : null;
}

export function endSession() {
  document.cookie = "authToken=; Path=/; Max-Age=0; SameSite=Lax";
}