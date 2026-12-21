// Vercel function: every /api/* request lands here (see vercel.json) and is handled by app.js.
import { handleApi } from '../app.js';

export default function handler(req, res) {
  return handleApi(req, res);
}
