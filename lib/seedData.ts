import type { Stop } from "./types";

export const DEPOT: Stop = {
  id: "depot",
  label: "Higiensec — Av. José Vasconcelos 1400, Col. Santa Engracia",
  lat: 25.6558,
  lon: -100.4015,
  kind: "depot",
};

export const SEED_STOPS: Stop[] = [
  { id: "s1", label: "Calzada del Valle 300, Col. del Valle", lat: 25.6495, lon: -100.383, kind: "stop" },
  { id: "s2", label: "Av. Gómez Morín 815, Col. Montebello", lat: 25.6462, lon: -100.3745, kind: "stop" },
  { id: "s3", label: "Río Nazas 120, Col. del Valle", lat: 25.651, lon: -100.3795, kind: "stop" },
  { id: "s4", label: "Humberto Lobo 500, Col. del Valle", lat: 25.6531, lon: -100.3812, kind: "stop" },
  { id: "s5", label: "Av. Vasconcelos 2100, Col. del Valle", lat: 25.6549, lon: -100.3901, kind: "stop" },
  { id: "s6", label: "Calle Río Sena 220, Col. del Valle", lat: 25.6518, lon: -100.3838, kind: "stop" },
  { id: "s7", label: "Av. Lázaro Cárdenas 2400, Col. Residencial San Agustín", lat: 25.6602, lon: -100.369, kind: "stop" },
  { id: "s8", label: "Corregidora 200, Centro de San Pedro", lat: 25.6588, lon: -100.4025, kind: "stop" },
  { id: "s9", label: "Josefa Ortiz de Domínguez 150, Centro de San Pedro", lat: 25.6595, lon: -100.404, kind: "stop" },
  { id: "s10", label: "Av. Roberto Garza Sada 3000, Col. Del Paseo Residencial", lat: 25.648, lon: -100.361, kind: "stop" },
];
