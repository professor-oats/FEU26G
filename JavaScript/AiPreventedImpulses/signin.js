/*
const testdate = new Date();
console.log(testdate);
console.log(Date.parse(testdate));
console.log(Date.now());
 */

import { startSession, getUser } from "./session.js";

/* Start the JWT cookie creation */
/*
const TIMESTAMP = Date.now();
const exp = TIMESTAMP + 30 * 60 * 1000; // Thirty minutes unless shorter with refresh == be nice
 */

/*
const guestTokenContent = {
  "sub": "authToken",
  "iss": "boo",
  "name": "noob",
  "admin": false
}
 */

function createGuestContent() {
  return {
    sub: `guest:${crypto.randomUUID()}`,
    iss: "boo",
    name: "noob",
    admin: false
  };
}

const adminTokenContent = {
  sub: "admin:1",
  iss: "boo",
  name: "Jazz MightBeard",
  admin: true
};

document.querySelector("#signin-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  const username = document.querySelector("#username").value;
  const password = document.querySelector("#password").value;

  if (username === "admin" && password === "admin") {
    await startSession(adminTokenContent);
  } else {
    const user = await getUser();
    await startSession(user?.admin === false ? user : createGuestContent());
  }

  location.href = "complementary.html";
});

