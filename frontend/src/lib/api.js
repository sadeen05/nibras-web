const API = 'http://localhost:5000';

export const api = {
  post: (path, body, token) => fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body)
  }).then(r => r.json()),

  get: (path, token) => fetch(`${API}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  }).then(r => r.json()),

  put: (path, body, token) => fetch(`${API}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body)
  }).then(r => r.json()),
};
