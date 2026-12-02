export function validName(name) {
  return typeof name === "string" && name.trim().length >= 20 && name.trim().length <= 60;
}
export function validPassword(password) {
  return typeof password === "string" &&
    password.length >= 8 && password.length <= 16 &&
    /[A-Z]/.test(password) && /[^A-Za-z0-9]/.test(password);
}
export function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "");
}
export function validAddress(address) {
  return typeof address === "string" && address.trim().length > 0 && address.length <= 400;
}
