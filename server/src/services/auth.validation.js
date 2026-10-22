export function isValidCredentials(username, password) {
  return typeof username === "string"
    && /^[a-zA-Z0-9_]{3,32}$/.test(username)
    && typeof password === "string"
    && password.length >= 8
    && Buffer.byteLength(password, "utf8") <= 72;
}
