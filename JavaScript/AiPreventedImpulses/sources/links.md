https://medium.com/@drawer_223/7-advanced-techniques-for-using-async-await-in-javascript-e890bf087413
https://www.geeksforgeeks.org/javascript/async-await-function-in-javascript/
https://albertwalicki.com/learn/solutions/how-to-get-the-selected-radio-button-value
https://www.joshwcomeau.com/animation/color-shifting/
https://www.joshwcomeau.com/css/interop-2027/

## JWT
https://mojoauth.com/security-guides/hmac-sha256-in-javascript-in-browser
https://www.jonathan-petitcolas.com/2014/11/27/creating-json-web-token-in-javascript/
https://ronss.medium.com/step-by-step-guide-to-jwt-in-javascript-e71b254ff3cc
https://datatracker.ietf.org/doc/html/rfc7519

https://fusionauth.io/articles/tokens/revoking-jwts

```
// each map holds { revokedAt, expiresAt } in milliseconds
const byRefreshToken = new Map(); // refresh token Id
const byUser = new Map(); // `${userId}:${applicationId}`
const byApplication = new Map(); // Application Id

function remember(map, key, revokedAt, ttlSeconds) {
  // after expiresAt, every JWT issued before the revocation has expired anyway
  const expiresAt = revokedAt + ttlSeconds * 1000;
  const current = map.get(key);
  if (!current || current.revokedAt < revokedAt) {
    map.set(key, { revokedAt, expiresAt });
  }
}

// call with the body of a jwt.refresh-token.revoke event
export function recordRevocation(event) {
  const revokedAt = event.createInstant;
  const ttls = event.applicationTimeToLiveInSeconds;
  if (event.refreshToken) {
    // one refresh token
    remember(byRefreshToken, event.refreshToken.id, revokedAt, ttls[event.refreshToken.applicationId]);
  } else if (event.userId) {
    // all of a user's refresh tokens, for each Application in the map
    for (const [applicationId, ttl] of Object.entries(ttls)) {
      remember(byUser, `${event.userId}:${applicationId}`, revokedAt, ttl);
    }
  } else if (event.applicationId) {
    // all refresh tokens for an Application
    for (const [applicationId, ttl] of Object.entries(ttls)) {
      remember(byApplication, applicationId, revokedAt, ttl);
    }
  }
}

// call with the claims of a JWT that passed signature verification
export function isRevoked(claims) {
  const issuedAt = claims.iat * 1000;
  return [
    byRefreshToken.get(claims.sid),
    byUser.get(`${claims.sub}:${claims.applicationId}`),
    byApplication.get(claims.applicationId),
  ].some((revocation) => revocation && issuedAt <= revocation.revokedAt);
}

function removeExpired() {
  const now = Date.now();
  for (const map of [byRefreshToken, byUser, byApplication]) {
    for (const [key, revocation] of map) {
      if (revocation.expiresAt < now) {
        map.delete(key);
      }
    }
  }
}

setInterval(removeExpired, 60 * 1000).unref();
``` 

https://www.geeksforgeeks.org/node-js/how-long-jwt-token-valid/

## Good to know and test further on

https://dev.to/ihssmaheel/stop-storing-jwts-in-localstorage-heres-why-3l7e

## session vs. localStorage vs. cookies

https://www.youtube.com/watch?v=GihQAC1I39Q