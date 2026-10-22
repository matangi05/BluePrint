export function isValidName(name) {
  return typeof name === "string" && name.trim().length > 0 && name.trim().length <= 120;
}

export function isValidDescription(description) {
  return description === undefined
    || (typeof description === "string" && description.trim().length <= 2000);
}
