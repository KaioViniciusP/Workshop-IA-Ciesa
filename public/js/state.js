export const state = { user: null };

let renderToken = 0;

export function nextRenderToken() {
  renderToken += 1;
  return renderToken;
}

export function isCurrent(token) {
  return token === renderToken;
}
