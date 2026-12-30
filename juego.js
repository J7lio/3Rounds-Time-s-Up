// Reglas del juego, sin nada de interfaz. Se prueba con: node --test

export const RONDAS = [
  {
    nombre: "Describe",
    regla: "Di lo que quieras menos el nombre, partes de él o derivados. Intentos ilimitados.",
    prohibido: "No se puede pasar, pero sí rechazar una palabra para cambiarla por otra.",
    pasar: false,
  },
  {
    nombre: "Una palabra",
    regla: "Una única palabra por tarjeta. Tu equipo solo tiene un intento.",
    prohibido: "Si fallan o te atascas, pasa a la siguiente.",
    pasar: true,
  },
  {
    nombre: "Mímica",
    regla: "Solo gestos y sonidos, ni una palabra. Tu equipo solo tiene un intento.",
    prohibido: "Si fallan o te atascas, pasa a la siguiente.",
    pasar: true,
  },
];

export const normalizar = (t) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

export function barajar(lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Elige n palabras. Primero las prioritarias, luego las que no han salido
// en partidas recientes y, si no llega, las ya usadas.
export function elegirPalabras(banco, n, { prioritarias = [], usadas = [] } = {}) {
  const pri = new Set(prioritarias);
  const ya = new Set(usadas);
  const resto = banco.filter((p) => !pri.has(p));
  return [
    ...barajar(prioritarias),
    ...barajar(resto.filter((p) => !ya.has(p))),
    ...barajar(resto.filter((p) => ya.has(p))),
  ].slice(0, n);
}

// equipos: [{ nombre, jugadores: [..] }]
export function crearPartida({ equipos, palabras, segundos }) {
  return {
    equipos: equipos.map((e) => ({ ...e, puntos: [0, 0, 0], turnos: 0 })),
    palabras: [...palabras],
    segundos,
    ronda: 0,
    equipo: Math.floor(Math.random() * equipos.length),
    mazo: barajar(palabras),
    turno: null,
    fase: "listo", // listo -> jugando -> revision -> (listo | finRonda | fin)
  };
}

export const equipoActual = (p) => p.equipos[p.equipo];

export function jugadorActual(p) {
  const e = equipoActual(p);
  return e.jugadores.length ? e.jugadores[e.turnos % e.jugadores.length] : null;
}

export function empezarTurno(p) {
  p.turno = { jugadas: [], rechazadas: [] };
  p.fase = "jugando";
}

export const tarjeta = (p) => p.mazo[0];

// Resuelve la tarjeta visible. Las falladas o pasadas quedan apartadas hasta
// el final del turno, así nadie tiene dos intentos seguidos con la misma.
function resolver(p, acertada) {
  p.turno.jugadas.push({ palabra: p.mazo.shift(), acertada });
  if (!p.mazo.length) p.fase = "revision";
}

export const acertar = (p) => resolver(p, true);

export function pasar(p) {
  if (!RONDAS[p.ronda].pasar) throw new Error("En la ronda 1 no se puede pasar");
  resolver(p, false);
}

// Solo en la ronda 1: cambia la tarjeta visible por otra nueva para toda la partida.
// Devuelve la palabra rechazada.
export function rechazar(p, nueva) {
  if (p.ronda !== 0) throw new Error("Solo se puede rechazar en la ronda 1");
  if (!nueva || p.palabras.includes(nueva)) throw new Error("Hace falta una palabra nueva");
  const vieja = p.mazo[0];
  p.mazo[0] = nueva;
  p.palabras[p.palabras.indexOf(vieja)] = nueva;
  p.turno.rechazadas.push(vieja);
  return vieja;
}

// Se acaba el tiempo, o hay pista ilegal en la ronda 1: la tarjeta visible no cuenta.
export function terminarTurno(p) {
  if (p.fase !== "jugando") return;
  resolver(p, false);
  p.fase = "revision";
}

// Corrige un toque equivocado antes de confirmar el turno.
export function alternarJugada(p, i) {
  p.turno.jugadas[i].acertada = !p.turno.jugadas[i].acertada;
}

export function confirmarTurno(p) {
  const e = equipoActual(p);
  const { jugadas } = p.turno;
  e.puntos[p.ronda] += jugadas.filter((j) => j.acertada).length;
  e.turnos++;
  p.mazo = barajar([...p.mazo, ...jugadas.filter((j) => !j.acertada).map((j) => j.palabra)]);
  p.turno = null;
  p.equipo = (p.equipo + 1) % p.equipos.length;
  if (p.mazo.length) p.fase = "listo";
  else p.fase = p.ronda === 2 ? "fin" : "finRonda";
}

export function siguienteRonda(p) {
  p.ronda++;
  p.mazo = barajar(p.palabras);
  p.fase = "listo";
}

export const total = (e) => e.puntos.reduce((a, b) => a + b, 0);

export function ganadores(p) {
  const max = Math.max(...p.equipos.map(total));
  return p.equipos.filter((e) => total(e) === max);
}

// Reparto oficial: n tarjetas entre todos, más 2 por jugador, y cada uno descarta 2.
export function repartir(palabras, nJugadores) {
  const manos = Array.from({ length: nJugadores }, () => []);
  palabras.forEach((p, i) => manos[i % nJugadores].push(p));
  return manos;
}
