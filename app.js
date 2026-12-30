import * as J from "./juego.js";

const $app = document.getElementById("app");

// ---------- Datos guardados en el móvil ----------
const leer = (clave, porDefecto) => {
  try { return JSON.parse(localStorage.getItem("tu." + clave)) ?? porDefecto; } catch { return porDefecto; }
};
const guardar = (clave, valor) => {
  try { localStorage.setItem("tu." + clave, JSON.stringify(valor)); } catch { /* modo privado */ }
};

const config = {
  equipos: [{ nombre: "", jugadores: "" }, { nombre: "", jugadores: "" }],
  tarjetas: 40, segundos: 30, banco: "completar", descarte: false,
  ...leer("config", {}),
};
// Antes esto era «Todas» más un interruptor aparte
if ("propiasSiempre" in config) {
  if (config.banco === "todas" && config.propiasSiempre) config.banco = "completar";
  delete config.propiasSiempre;
}
let propias = leer("propias", []);
let ocultas = leer("ocultas", []);
let partida = leer("partida", null);
let palabrasPdf = [];

const guardarConfig = () => guardar("config", config);
const guardarPartida = () => guardar("partida", partida);

function banco() {
  const fuera = new Set(ocultas);
  const pdf = palabrasPdf.filter((p) => !fuera.has(p));
  const mias = propias.filter((p) => !fuera.has(p));
  if (config.banco === "pdf") return pdf;
  if (config.banco === "propias") return mias;
  return [...pdf, ...mias];
}

// En «Mías + PDF» las propias van primero y el PDF completa lo que falte
function misPrioritarias(disponibles) {
  if (config.banco !== "completar") return [];
  const mias = new Set(propias);
  return disponibles.filter((p) => mias.has(p));
}

// ---------- Utilidades de interfaz ----------
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Dibuja una pantalla y enlaza cada [data-a="x"] con acciones.x
function pintar(html, acciones = {}) {
  $app.innerHTML = `<section class="pantalla">${html}</section>`;
  for (const el of $app.querySelectorAll("[data-a]")) {
    el.addEventListener("click", () => acciones[el.dataset.a](el.dataset.v, el));
  }
  scrollTo(0, 0);
}

let audio;
function prepararAudio() {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* sin sonido */ }
}
function pitido(hz, seg) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = hz;
  g.gain.setValueAtTime(0.25, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seg);
  o.connect(g).connect(audio.destination);
  o.start(); o.stop(audio.currentTime + seg);
}
const vibrar = (patron) => navigator.vibrate?.(patron);

// Evita que la pantalla se apague durante el turno (solo disponible en https)
let bloqueo;
async function pantallaEncendida(si) {
  try {
    if (si) bloqueo = await navigator.wakeLock?.request("screen");
    else { await bloqueo?.release(); bloqueo = null; }
  } catch { /* no disponible */ }
}

// ---------- Inicio ----------
function inicio() {
  pintar(`
    <div class="crece centro">
      <h1 style="font-size:56px">3Rounds<br>Time's Up</h1>
      <p class="suave">Las mismas tarjetas, tres rondas:<br>describir, una palabra y mímica.</p>
    </div>
    ${partida ? `<button class="primario" data-a="seguir">Continuar partida</button>` : ""}
    <button class="${partida ? "" : "primario"}" data-a="nueva">Nueva partida</button>
    <button data-a="palabras">Palabras</button>
    <button data-a="reglas">Reglas</button>
  `, { seguir: mostrarPartida, nueva: configurar, palabras, reglas });
}

function reglas() {
  pintar(`
    <div class="fila cabecera"><h1>Reglas</h1><button data-a="volver">Volver</button></div>
    <div class="panel"><h2>Preparación</h2>
      <p>Haced equipos, mejor de dos personas. Se juega con un mazo de 40 tarjetas (podéis cambiar el número) y turnos de 30 segundos. El mismo mazo se usa en las tres rondas.</p></div>
    ${J.RONDAS.map((r, i) => `<div class="panel"><h2>Ronda ${i + 1}: ${r.nombre}</h2><p>${r.regla} ${r.prohibido}</p></div>`).join("")}
    <div class="panel"><h2>Puntos</h2>
      <p>Cada tarjeta acertada vale un punto. La ronda acaba cuando se vacía el mazo. Gana quien más sume en las tres rondas; si hay empate, se comparte la victoria.</p></div>
    <div class="panel"><h2>Pista ilegal</h2>
      <p>En la ronda 1, el turno termina y la tarjeta vuelve al mazo. En las rondas 2 y 3, la tarjeta se aparta hasta el siguiente turno.</p></div>
  `, { volver: inicio });
}

// ---------- Palabras ----------
// Añade palabras propias saltándose vacías y repetidas
function anadirPropias(lineas) {
  const existentes = new Set([...palabrasPdf, ...propias].map(J.normalizar));
  let nuevas = 0, repetidas = 0;
  for (const linea of lineas) {
    const t = linea.trim().replace(/\s+/g, " ");
    if (!t) continue;
    if (existentes.has(J.normalizar(t))) { repetidas++; continue; }
    existentes.add(J.normalizar(t));
    propias.push(t);
    nuevas++;
  }
  guardar("propias", propias);
  return { nuevas, repetidas };
}

function marcar(palabra, si) {
  ocultas = ocultas.filter((p) => p !== palabra);
  if (!si) ocultas.push(palabra);
  guardar("ocultas", ocultas);
}

// Devuelve la copia si el archivo es válido, o null
function leerCopia(texto) {
  const textos = (x) => Array.isArray(x) && x.every((t) => typeof t === "string");
  try {
    const d = JSON.parse(texto);
    return d?.app === "timesup" && textos(d.propias) && textos(d.desmarcadas) ? d : null;
  } catch { return null; }
}

function palabras() {
  pintar(`
    <div class="fila cabecera"><h1>Palabras</h1><button data-a="volver">Volver</button></div>
    <div class="panel">
      <h2>Añadir las tuyas</h2>
      <textarea id="nuevas" rows="3" aria-label="Palabras nuevas, una por línea" placeholder="Una por línea"></textarea>
      <p class="aviso" id="aviso" role="status"></p>
      <button class="primario" data-a="anadir">Añadir</button>
    </div>
    <div class="panel"><h2 id="tit-propias"></h2><ul class="lista" id="propias"></ul></div>
    <div class="panel">
      <h2>Copia de seguridad</h2>
      <p class="suave" style="margin-bottom:10px">Guarda en un archivo tus palabras y las que has desmarcado. Al importar se suman a las que ya tengas.</p>
      <div class="opciones"><button data-a="exportar">Exportar</button><button data-a="importar">Importar</button></div>
      <input type="file" id="archivo" accept=".json,application/json" hidden>
      <p class="aviso" id="aviso-copia" role="status" style="margin-top:10px"></p>
    </div>
    <div class="panel">
      <h2 id="tit-pdf"></h2>
      <p class="suave" style="margin-bottom:10px">Desmarca las que no quieras que salgan.</p>
      <input type="search" id="buscar" placeholder="Buscar" aria-label="Buscar en las tarjetas del PDF">
      <ul class="lista" id="pdf"></ul>
    </div>
  `, {
    volver: inicio,
    anadir() {
      const caja = document.getElementById("nuevas");
      const lineas = caja.value.split("\n");
      // Si ya existe pero está desmarcada, añadirla significa que vuelva a salir
      const pedidas = new Set(lineas.map(J.normalizar));
      const activas = ocultas.filter((p) => pedidas.has(J.normalizar(p)));
      ocultas = ocultas.filter((p) => !activas.includes(p));
      guardar("ocultas", ocultas);
      const { nuevas, repetidas } = anadirPropias(lineas);
      const yaEstaban = repetidas - activas.length;
      caja.value = "";
      document.getElementById("aviso").textContent = [
        nuevas && `Añadidas: ${nuevas}.`,
        activas.length && `Marcadas de nuevo: ${activas.length}.`,
        yaEstaban && `Ya estaban: ${yaEstaban}.`,
      ].filter(Boolean).join(" ") || "Escribe al menos una palabra.";
      listaPropias(); titulo(); listaPdf();
    },
    exportar() {
      const datos = JSON.stringify({ app: "timesup", propias, desmarcadas: ocultas }, null, 2);
      const url = URL.createObjectURL(new Blob([datos], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "timesup-palabras.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      avisoCopia(`Copia creada: ${propias.length} palabras tuyas y ${ocultas.length} desmarcadas.`);
    },
    importar() { archivo.click(); },
  });

  const archivo = document.getElementById("archivo");
  const avisoCopia = (t) => { document.getElementById("aviso-copia").textContent = t; };
  archivo.addEventListener("change", async () => {
    const fichero = archivo.files[0];
    if (!fichero) return;
    let texto;
    try { texto = await fichero.text(); } catch { texto = ""; }
    archivo.value = ""; // permite volver a elegir el mismo archivo
    const copia = leerCopia(texto);
    if (!copia) return avisoCopia("Ese archivo no es una copia de palabras de esta app. No se ha cambiado nada.");
    const { nuevas, repetidas } = anadirPropias(copia.propias);
    const antes = ocultas.length;
    const existen = new Set([...palabrasPdf, ...propias]);
    ocultas = [...new Set([...ocultas, ...copia.desmarcadas.filter((p) => existen.has(p))])];
    guardar("ocultas", ocultas);
    listaPropias(); titulo(); listaPdf();
    avisoCopia(`Añadidas: ${nuevas}. Ya estaban: ${repetidas}. Desmarcadas: ${ocultas.length - antes}.`);
  });

  const ulPropias = document.getElementById("propias");
  const ulPdf = document.getElementById("pdf");
  const buscar = document.getElementById("buscar");

  function listaPropias() {
    const fuera = new Set(ocultas);
    const activas = propias.filter((p) => !fuera.has(p)).length;
    document.getElementById("tit-propias").textContent =
      `Mis palabras (${activas === propias.length ? activas : `${activas} de ${propias.length}`})`;
    ulPropias.innerHTML = propias.length
      ? propias.map((p, i) => `<li class="item"><label class="interruptor"><input type="checkbox" data-i="${i}" ${fuera.has(p) ? "" : "checked"}><span>${esc(p)}</span></label><button data-i="${i}" aria-label="Borrar ${esc(p)}">Borrar</button></li>`).join("")
      : `<li class="suave">Todavía no has añadido ninguna.</li>`;
  }
  function titulo() {
    const fuera = new Set(ocultas);
    document.getElementById("tit-pdf").textContent =
      `Tarjetas del PDF (${palabrasPdf.filter((p) => !fuera.has(p)).length} de ${palabrasPdf.length})`;
  }
  function listaPdf() {
    const q = J.normalizar(buscar.value);
    const fuera = new Set(ocultas);
    ulPdf.innerHTML = palabrasPdf
      .map((p, i) => [p, i])
      .filter(([p]) => J.normalizar(p).includes(q))
      .map(([p, i]) => `<li><label class="interruptor"><span>${esc(p)}</span><input type="checkbox" data-i="${i}" ${fuera.has(p) ? "" : "checked"}></label></li>`)
      .join("") || `<li class="suave">No hay resultados.</li>`;
  }
  ulPropias.addEventListener("click", (e) => {
    if (e.target.tagName !== "BUTTON") return;
    const [p] = propias.splice(Number(e.target.dataset.i), 1);
    guardar("propias", propias);
    marcar(p, true); // al borrarla se olvida también que estaba desmarcada
    listaPropias();
  });
  ulPropias.addEventListener("change", (e) => {
    marcar(propias[e.target.dataset.i], e.target.checked);
    listaPropias();
  });
  ulPdf.addEventListener("change", (e) => {
    marcar(palabrasPdf[e.target.dataset.i], e.target.checked);
    titulo();
  });
  buscar.addEventListener("input", listaPdf);
  listaPropias(); titulo(); listaPdf();
}

// ---------- Configurar partida ----------
const MIN_TARJETAS = 5;

const equiposListos = () => config.equipos.map((e, i) => ({
  nombre: e.nombre.trim() || `Equipo ${i + 1}`,
  jugadores: e.jugadores.split(",").map((j) => j.trim()).filter(Boolean),
}));

// Jugadores para el reparto con descarte; sin nombres se suponen dos por equipo
const jugadoresReparto = () => equiposListos().flatMap((e) =>
  e.jugadores.length ? e.jugadores : [`${e.nombre}, jugador 1`, `${e.nombre}, jugador 2`]);

function configurar() {
  const disponibles = banco().length;
  const extra = config.descarte ? 2 * jugadoresReparto().length : 0;
  const maximo = disponibles - extra;
  const suficientes = maximo >= MIN_TARJETAS;
  // Se recorta solo para esta partida; la preferencia guardada no cambia
  const n = suficientes ? Math.min(config.tarjetas, maximo) : 0;
  const opcion = (accion, valor, texto, actual) =>
    `<button data-a="${accion}" data-v="${valor}" aria-pressed="${String(valor) === String(actual)}">${texto}</button>`;
  const y = scrollY;
  const mias = misPrioritarias(banco()).length;
  const detalle = {
    completar: !mias ? "No tienes palabras propias activas: saldrán todas del PDF."
      : mias >= n + extra ? `Tienes ${mias} palabras propias: saldrán solo tuyas, elegidas al azar.`
      : `Entran tus ${mias} y el resto, ${n + extra - mias}, se completa con el PDF.`,
    todas: "Las tuyas y las del PDF mezcladas, todas con la misma probabilidad.",
    pdf: "Solo las tarjetas del PDF.",
    propias: "Solo las que has añadido tú.",
  }[config.banco];

  pintar(`
    <div class="fila cabecera"><h1>Nueva partida</h1><button data-a="volver">Volver</button></div>
    <div class="panel">
      <h2>Equipos</h2>
      ${config.equipos.map((e, i) => `
        <div class="equipo">
          <div class="fila">
            <input class="ancho" type="text" data-e="${i}" data-c="nombre" value="${esc(e.nombre)}" placeholder="Equipo ${i + 1}" aria-label="Nombre del equipo ${i + 1}">
            ${config.equipos.length > 2 ? `<button class="quitar" data-a="quitar" data-v="${i}" aria-label="Quitar equipo ${i + 1}">✕</button>` : ""}
          </div>
          <input type="text" data-e="${i}" data-c="jugadores" value="${esc(e.jugadores)}" placeholder="Jugadores (opcional): Ana, Luis" aria-label="Jugadores del equipo ${i + 1}, separados por comas">
        </div>`).join("")}
      ${config.equipos.length < 8 ? `<button data-a="mas" style="width:100%">Añadir equipo</button>` : ""}
    </div>
    <div class="panel">
      <h2>Número de tarjetas</h2>
      <div class="contador">
        <button data-a="tarjetas" data-v="${n - 5}" aria-label="Cinco menos" ${n <= MIN_TARJETAS ? "disabled" : ""}>−</button>
        <output>${n}</output>
        <button data-a="tarjetas" data-v="${n + 5}" aria-label="Cinco más" ${n >= maximo ? "disabled" : ""}>+</button>
      </div>
      <div class="opciones">${[20, 30, 40, 50].map((v) => opcion("tarjetas", v, v, n)).join("")}</div>
      <p class="suave" style="margin-top:10px">Lo oficial son 40. Con 20 sale una partida corta.</p>
    </div>
    <div class="panel">
      <h2>Segundos por turno</h2>
      <div class="opciones">${[30, 45, 60, 90].map((v) => opcion("segundos", v, v, config.segundos)).join("")}</div>
    </div>
    <div class="panel">
      <h2>Palabras</h2>
      <div class="opciones dos">
        ${opcion("banco", "completar", "Mías + PDF", config.banco)}${opcion("banco", "todas", "Todas al azar", config.banco)}${opcion("banco", "pdf", "Solo PDF", config.banco)}${opcion("banco", "propias", "Solo mías", config.banco)}
      </div>
      <p class="suave" style="margin-top:10px">${suficientes ? detalle : ""} Hay ${disponibles} disponibles.</p>
      <label class="interruptor"><span>Descarte inicial<br><span class="suave">Cada jugador ve sus tarjetas y quita dos</span></span><input type="checkbox" id="descarte" ${config.descarte ? "checked" : ""}></label>
    </div>
    ${suficientes ? "" : `<p class="aviso">Hacen falta al menos ${MIN_TARJETAS + extra} palabras. Añade más o cambia la selección.</p>`}
    <button class="primario" data-a="empezar" ${suficientes ? "" : "disabled"}>Empezar</button>
  `, {
    volver: inicio,
    mas() { config.equipos.push({ nombre: "", jugadores: "" }); cambio(); },
    quitar(i) { config.equipos.splice(Number(i), 1); cambio(); },
    tarjetas(v) { config.tarjetas = Math.max(MIN_TARJETAS, Math.min(maximo, Number(v))); cambio(); },
    segundos(v) { config.segundos = Number(v); cambio(); },
    banco(v) { config.banco = v; cambio(); },
    empezar() {
      if (partida && !confirm("Hay una partida a medias. ¿Empezar otra y perderla?")) return;
      prepararMazo(n);
    },
  });
  scrollTo(0, y);

  function cambio() { guardarConfig(); configurar(); }
  for (const el of $app.querySelectorAll("input[type=text]")) {
    el.addEventListener("input", () => { config.equipos[el.dataset.e][el.dataset.c] = el.value; guardarConfig(); });
  }
  document.getElementById("descarte").addEventListener("change", (e) => { config.descarte = e.target.checked; cambio(); });
}

function prepararMazo(n) {
  const todas = banco();
  const jugadores = jugadoresReparto();
  // Los nombres pueden haber cambiado desde que se calculó n
  const extra = config.descarte ? 2 * jugadores.length : 0;
  n = Math.min(n, todas.length - extra);
  if (n < MIN_TARJETAS) return configurar();

  const elegidas = J.elegirPalabras(todas, n + extra, {
    prioritarias: misPrioritarias(todas),
    usadas: leer("usadas", []),
  });
  if (!config.descarte) return empezarPartida(elegidas);

  const manos = J.repartir(J.barajar(elegidas), jugadores.length);
  descartar(0, []);

  function descartar(i, mazo) {
    if (i === manos.length) return empezarPartida(mazo);
    pintar(`
      <div class="crece centro">
        <p class="suave">Descarte ${i + 1} de ${manos.length}</p>
        <h1>Pasa el móvil a ${esc(jugadores[i])}</h1>
        <p>Mira tus tarjetas sin enseñarlas y quita dos.</p>
      </div>
      <button class="primario" data-a="ver">Ver mis tarjetas</button>
    `, { ver });
    function ver() {
      const fuera = new Set();
      pintar(`
        <h1>Quita dos</h1>
        <div class="panel"><ul class="lista">${manos[i].map((p, k) =>
          `<li><label class="interruptor"><span>${esc(p)}</span><input type="checkbox" data-k="${k}" aria-label="Quitar ${esc(p)}"></label></li>`).join("")}</ul></div>
        <button class="primario" id="ok" data-a="ok" disabled>Quitar 0 de 2</button>
      `, { ok: () => descartar(i + 1, [...mazo, ...manos[i].filter((_, k) => !fuera.has(k))]) });
      const ok = document.getElementById("ok");
      const casillas = [...$app.querySelectorAll("input")];
      for (const c of casillas) c.addEventListener("change", () => {
        if (c.checked) fuera.add(Number(c.dataset.k)); else fuera.delete(Number(c.dataset.k));
        for (const x of casillas) x.disabled = fuera.size === 2 && !x.checked;
        ok.disabled = fuera.size !== 2;
        ok.textContent = fuera.size === 2 ? "Quitar estas dos" : `Quitar ${fuera.size} de 2`;
      });
    }
  }
}

function empezarPartida(mazo) {
  // Recuerda lo ya jugado para no repetir tarjetas entre partidas
  const usadas = [...new Set([...leer("usadas", []), ...mazo])];
  guardar("usadas", usadas.length >= banco().length ? mazo : usadas);
  partida = J.crearPartida({ equipos: equiposListos(), palabras: mazo, segundos: config.segundos });
  guardarPartida();
  mostrarPartida();
}

// ---------- Partida ----------
function mostrarPartida() {
  // Si se cerró la app a mitad de un turno, lo ya acertado se conserva para revisarlo
  if (partida.fase === "jugando") { J.terminarTurno(partida); guardarPartida(); }
  ({ listo, revision, finRonda, fin })[partida.fase]();
}

function salir() { inicio(); }

const marcador = () => `
  <div class="panel"><table>
    <thead><tr><th>Equipo</th><th>R1</th><th>R2</th><th>R3</th><th>Total</th></tr></thead>
    <tbody>${[...partida.equipos].sort((a, b) => J.total(b) - J.total(a)).map((e) =>
      `<tr><td>${esc(e.nombre)}</td>${e.puntos.map((x) => `<td>${x}</td>`).join("")}<td>${J.total(e)}</td></tr>`).join("")}</tbody>
  </table></div>`;

function listo() {
  const r = J.RONDAS[partida.ronda];
  const jugador = J.jugadorActual(partida);
  pintar(`
    <div class="fila cabecera">
      <p class="suave">Quedan ${partida.mazo.length} de ${partida.palabras.length} tarjetas</p>
      <button class="enlace" data-a="salir">Salir</button>
    </div>
    <div class="crece centro">
      <p class="suave">Turno de</p>
      <h1 style="font-size:42px;overflow-wrap:anywhere">${esc(J.equipoActual(partida).nombre)}</h1>
      ${jugador ? `<p>Da las pistas <strong>${esc(jugador)}</strong></p>` : ""}
      <div class="panel"><h2>Ronda ${partida.ronda + 1}: ${r.nombre}</h2><p>${r.regla}</p><p class="suave" style="margin-top:8px">${r.prohibido}</p></div>
    </div>
    ${marcador()}
    <button class="primario" data-a="ya">Empezar turno</button>
  `, { salir, ya: jugar });
}

function jugar() {
  prepararAudio();
  pantallaEncendida(true);
  J.empezarTurno(partida);
  guardarPartida();

  const totalMs = partida.segundos * 1000;
  let restante = totalMs, desde = performance.now(), pausado = false, ultimo = null, bloqueadoHasta = 0;
  const queda = () => (pausado ? restante : restante - (performance.now() - desde));
  const intervalo = setInterval(tic, 100);
  document.addEventListener("visibilitychange", alOcultar);
  carta();

  function carta() {
    const r = J.RONDAS[partida.ronda];
    const aciertos = partida.turno.jugadas.filter((j) => j.acertada).length;
    const hayRepuesto = !r.pasar && repuestos().length > 0;
    pintar(`
      <div class="fila cabecera">
        <div class="reloj" id="reloj" role="timer"></div>
        <button data-a="pausa">Pausa</button>
      </div>
      <div class="barra"><i id="barra"></i></div>
      <div class="tarjeta">
        <div class="franja">Ronda ${partida.ronda + 1}: ${r.nombre}</div>
        <div class="nombre"><span id="nombre">${esc(J.tarjeta(partida))}</span></div>
      </div>
      <p class="centro suave">Aciertos en este turno: ${aciertos}</p>
      <div class="acciones">
        ${r.pasar ? `<button class="mal" data-a="pasar">Fallo o paso</button>`
          : `<button data-a="rechazar" ${hayRepuesto ? "" : "disabled"}>Rechazar palabra</button>`}
        <button class="bien" data-a="acertar">Acierto</button>
      </div>
      ${r.pasar ? "" : `<button class="enlace" data-a="ilegal">Pista ilegal: terminar turno</button>`}
    `, {
      acertar: () => jugada(J.acertar), pasar: () => jugada(J.pasar), rechazar: () => jugada(rechazar),
      ilegal: () => { if (listoParaTocar()) acabar(false); }, pausa: pausar,
    });
    ajustarNombre();
    dibujarReloj();
  }

  // Palabras activas que no están ya en esta partida
  function repuestos() {
    const dentro = new Set(partida.palabras);
    return banco().filter((p) => !dentro.has(p));
  }
  // Desmarca la palabra visible para siempre y pone otra en su lugar
  function rechazar() {
    const usadas = leer("usadas", []);
    const libres = repuestos();
    const [nueva] = J.elegirPalabras(libres, 1, { prioritarias: misPrioritarias(libres), usadas });
    marcar(J.rechazar(partida, nueva), false);
    guardar("usadas", [...new Set([...usadas, nueva])]);
  }

  // Un doble toque involuntario no debe resolver dos tarjetas
  function listoParaTocar() {
    if (performance.now() < bloqueadoHasta) return false;
    bloqueadoHasta = performance.now() + 350;
    return true;
  }
  function jugada(accion) {
    if (!listoParaTocar()) return;
    if (queda() <= 0) return acabar(true);
    accion(partida);
    guardarPartida();
    vibrar(30);
    if (partida.fase === "revision") return acabar(false);
    carta();
  }
  function pausar() {
    if (pausado) return;
    restante = queda();
    pausado = true;
    pintar(`
      <div class="crece centro"><h1>En pausa</h1><p class="suave">Quedan ${Math.ceil(restante / 1000)} segundos. La tarjeta está oculta.</p></div>
      <button class="primario" data-a="seguir">Seguir</button>
    `, { seguir() { pausado = false; desde = performance.now(); pantallaEncendida(true); carta(); } });
  }
  function alOcultar() { if (document.hidden) pausar(); }
  function dibujarReloj() {
    const s = Math.max(0, Math.ceil(queda() / 1000));
    const reloj = document.getElementById("reloj");
    reloj.textContent = s;
    reloj.classList.toggle("apura", s <= 5);
    document.getElementById("barra").style.transform = `scaleX(${Math.max(0, queda() / totalMs)})`;
    return s;
  }
  function tic() {
    if (pausado) return;
    if (queda() <= 0) return acabar(true);
    const s = dibujarReloj();
    if (s !== ultimo && s <= 5) pitido(660, 0.08);
    ultimo = s;
  }
  function acabar(porTiempo) {
    clearInterval(intervalo);
    document.removeEventListener("visibilitychange", alOcultar);
    pantallaEncendida(false);
    J.terminarTurno(partida);
    guardarPartida();
    if (porTiempo) { pitido(220, 0.9); vibrar([200, 100, 400]); }
    revision(porTiempo ? "¡Tiempo!" : "Fin del turno");
    // Evita confirmar sin querer si se estaba pulsando al acabar el tiempo
    for (const b of $app.querySelectorAll("button")) {
      b.disabled = true;
      setTimeout(() => { b.disabled = false; }, 700);
    }
  }
}

// Reduce la letra hasta que la palabra más larga quepa en la tarjeta
function ajustarNombre() {
  const el = document.getElementById("nombre");
  const caja = el.parentElement;
  let px = parseFloat(getComputedStyle(caja).fontSize);
  while (px > 16 && (caja.scrollWidth > caja.clientWidth || el.offsetWidth > caja.clientWidth - 28)) {
    caja.style.fontSize = --px + "px";
  }
}

function revision(titulo = "Fin del turno") {
  const { jugadas } = partida.turno;
  const aciertos = jugadas.filter((j) => j.acertada).length;
  pintar(`
    <h1>${titulo}</h1>
    <p>${esc(J.equipoActual(partida).nombre)} suma <strong>${aciertos}</strong> ${aciertos === 1 ? "punto" : "puntos"}.</p>
    <div class="panel"><ul class="lista">${jugadas.map((j, i) => `
      <li><button class="jugada" data-a="cambiar" data-v="${i}"><span>${esc(j.palabra)}</span><span class="marca ${j.acertada ? "si" : ""}">${j.acertada ? "Acierto" : "No"}</span></button></li>`).join("")}</ul></div>
    <p class="suave">¿Os habéis equivocado al pulsar? Toca una tarjeta para cambiarla.</p>
    ${partida.turno.rechazadas?.length ? `<p class="suave">Rechazadas y desmarcadas: ${partida.turno.rechazadas.map(esc).join(", ")}. Puedes volver a marcarlas en «Palabras».</p>` : ""}
    <div style="flex:1"></div>
    <button class="primario" data-a="ok">Confirmar turno</button>
  `, {
    cambiar(i) { J.alternarJugada(partida, Number(i)); guardarPartida(); revision(titulo); },
    ok() { J.confirmarTurno(partida); guardarPartida(); mostrarPartida(); },
  });
}

function finRonda() {
  const r = J.RONDAS[partida.ronda + 1];
  pintar(`
    <h1>Fin de la ronda ${partida.ronda + 1}</h1>
    ${marcador()}
    <div class="crece"><div class="panel"><h2>Ahora, ronda ${partida.ronda + 2}: ${r.nombre}</h2>
      <p>${r.regla} ${r.prohibido}</p><p class="suave" style="margin-top:8px">Vuelven las mismas ${partida.palabras.length} tarjetas.</p></div></div>
    <button class="primario" data-a="ok">Empezar ronda ${partida.ronda + 2}</button>
  `, { ok() { J.siguienteRonda(partida); guardarPartida(); mostrarPartida(); } });
}

function fin() {
  const g = J.ganadores(partida).map((e) => esc(e.nombre));
  const cerrar = (destino) => () => { partida = null; guardarPartida(); destino(); };
  pintar(`
    <div class="crece centro">
      <p class="suave">${g.length > 1 ? "Empate, victoria compartida" : "Gana"}</p>
      <h1 style="font-size:44px;overflow-wrap:anywhere">${g.join(" y ")}</h1>
    </div>
    ${marcador()}
    <button class="primario" data-a="otra">Otra partida</button>
    <button data-a="inicio">Inicio</button>
  `, { otra: cerrar(configurar), inicio: cerrar(inicio) });
}

// ---------- Arranque ----------
try {
  const r = await fetch("palabras.txt");
  if (!r.ok) throw new Error(r.status);
  palabrasPdf = [...new Set((await r.text()).split(/\r?\n/).map((l) => l.trim()).filter(Boolean))];
  const existen = new Set([...palabrasPdf, ...propias]);
  ocultas = ocultas.filter((p) => existen.has(p));
  inicio();
} catch {
  pintar(`<div class="crece"><h1>No se han podido cargar las palabras</h1><p>Comprueba que el servidor está en marcha y recarga la página.</p></div>`);
}
navigator.serviceWorker?.register("sw.js").catch(() => {});
