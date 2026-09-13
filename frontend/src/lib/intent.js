export const INTENT_KEY = "dabba_intent";

export function getIntent() {
  return localStorage.getItem(INTENT_KEY);
}

export function setIntent(intent) {
  localStorage.setItem(INTENT_KEY, intent);
}

export function clearIntent() {
  localStorage.removeItem(INTENT_KEY);
}

export function homePath(user) {
  if (user?.role === "ADMIN") return "/admin";
  if (user?.role === "PROVIDER") return "/kitchen";
  if (user?.role === "CUSTOMER") return "/dashboard";
  if (getIntent() === "PROVIDER") return "/register?role=PROVIDER";
  return "/providers";
}
