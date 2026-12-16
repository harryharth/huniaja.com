import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Sebagian data lama tersimpan dengan karakter rusak (mis. "2â€“3" untuk "2–3").
// Perbaiki saat ditampilkan supaya pengunjung melihat teks yang benar.
const MOJIBAKE = [
  ["â€“", "–"], // –
  ["â€”", "—"], // —
  ["â€™", "’"], // ’
  ["â€˜", "‘"], // ‘
  ["â€œ", "“"], // “
  ["â€\u009d", "”"], // ”
  ["â€¦", "…"], // …
  ["â€¢", "•"], // •
  ["Â²", "²"], // ²
  ["Â ", " "],
];
function fixText(v) {
  if (typeof v === "string") {
    if (v.indexOf("â€") === -1 && v.indexOf("Â") === -1) return v;
    return MOJIBAKE.reduce((s, [bad, good]) => s.split(bad).join(good), v);
  }
  if (Array.isArray(v)) return v.map(fixText);
  if (v && typeof v === "object") {
    const out = {};
    Object.keys(v).forEach((k) => {
      out[k] = fixText(v[k]);
    });
    return out;
  }
  return v;
}

export async function fetchProperties() {
  try {
    const { data } = await axios.get(`${API}/properties`);
    return fixText(data || []);
  } catch (e) {
    return [];
  }
}

export async function fetchProperty(id) {
  try {
    const { data } = await axios.get(`${API}/properties/${id}`);
    return fixText(data);
  } catch (e) {
    return null;
  }
}

// Submit a public form (konsultasi | karir | kontak | brosur | titip) to the backend.
// Returns { ok, id } on success or throws on network error.
export async function submitLead(type, payload) {
  const { data } = await axios.post(`${API}/submissions/${type}`, payload);
  return data;
}
