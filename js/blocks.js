// DroPro – Blockdefinitionen, Code-Generatoren (JavaScript zum Ausführen, Python zum Lernen) und Werkzeugkasten.
/* global Blockly, javascript, python */

const C = {
  start: '#F2A93B', flight: '#3B82F6', move: '#14B8A6', trick: '#E0567A',
  sensor: '#8B5CF6', pad: '#F97316', swarm: '#64748B', control: '#EAB308',
};

const DIRS = [['vorwärts', 'forward'], ['rückwärts', 'back'], ['nach links', 'left'], ['nach rechts', 'right'], ['nach oben', 'up'], ['nach unten', 'down']];

Blockly.common.defineBlocksWithJsonArray([
  { type: 'dp_start', message0: '▶ Wenn Start gedrückt', nextStatement: null, colour: C.start, hat: 'cap',
    tooltip: 'Alles unter diesem Block läuft, wenn du auf Start drückst. Mehrere Startblöcke laufen gleichzeitig.' },
  { type: 'dp_takeoff', message0: '🛫 abheben', previousStatement: null, nextStatement: null, colour: C.flight,
    tooltip: 'Die Drohne startet und schwebt in etwa 80 cm Höhe.' },
  { type: 'dp_land', message0: '🛬 landen', previousStatement: null, nextStatement: null, colour: C.flight,
    tooltip: 'Die Drohne landet langsam.' },
  { type: 'dp_emergency', message0: '⛔ Notaus (Motoren sofort aus!)', previousStatement: null, colour: '#DC2626',
    tooltip: 'Schaltet sofort alle Motoren aus. Die Drohne fällt herunter! Nur im Notfall.' },
  { type: 'dp_move', message0: 'fliege %1 %2 cm', args0: [
      { type: 'field_dropdown', name: 'DIR', options: DIRS },
      { type: 'input_value', name: 'CM', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C.move,
    tooltip: 'Fliegt eine Strecke von 20 bis 500 cm.' },
  { type: 'dp_turn', message0: 'drehe %1 um %2 Grad', args0: [
      { type: 'field_dropdown', name: 'DIR', options: [['↻ nach rechts', 'cw'], ['↺ nach links', 'ccw']] },
      { type: 'input_value', name: 'DEG', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C.move,
    tooltip: 'Dreht die Drohne auf der Stelle (1 bis 360 Grad).' },
  { type: 'dp_go', message0: 'fliege zu x %1 y %2 z %3 mit %4 cm/s', args0: [
      { type: 'input_value', name: 'X', check: 'Number' }, { type: 'input_value', name: 'Y', check: 'Number' },
      { type: 'input_value', name: 'Z', check: 'Number' }, { type: 'input_value', name: 'S', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C.move,
    tooltip: 'Fliegt zu einem Punkt relativ zur aktuellen Position. x = vorne, y = links, z = oben (in cm).' },
  { type: 'dp_curve', message0: 'fliege Kurve über x %1 y %2 z %3 nach x %4 y %5 z %6 mit %7 cm/s', args0: [
      { type: 'input_value', name: 'X1', check: 'Number' }, { type: 'input_value', name: 'Y1', check: 'Number' },
      { type: 'input_value', name: 'Z1', check: 'Number' }, { type: 'input_value', name: 'X2', check: 'Number' },
      { type: 'input_value', name: 'Y2', check: 'Number' }, { type: 'input_value', name: 'Z2', check: 'Number' },
      { type: 'input_value', name: 'S', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C.move,
    tooltip: 'Fliegt einen Bogen durch den ersten Punkt zum zweiten Punkt (10 bis 60 cm/s).' },
  { type: 'dp_speed', message0: 'setze Geschwindigkeit auf %1 cm/s', args0: [
      { type: 'input_value', name: 'S', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C.move,
    tooltip: 'Geschwindigkeit für alle folgenden Flugbefehle (10 bis 100 cm/s).' },
  { type: 'dp_flip', message0: '🤸 Salto %1', args0: [
      { type: 'field_dropdown', name: 'DIR', options: [['vorwärts', 'f'], ['rückwärts', 'b'], ['nach links', 'l'], ['nach rechts', 'r']] }],
    previousStatement: null, nextStatement: null, colour: C.trick,
    tooltip: 'Ein Überschlag. Klappt nur, wenn der Akku über 50 % geladen ist.' },
  { type: 'dp_photo', message0: '📸 Foto aufnehmen', previousStatement: null, nextStatement: null, colour: C.trick,
    tooltip: 'Speichert ein Bild aus der Kamera (im Simulator: aus der Drohnenkamera).' },
  { type: 'dp_wait', message0: '⏱ warte %1 Sekunden', args0: [{ type: 'input_value', name: 'SEC', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C.control,
    tooltip: 'Wartet. Die Drohne schwebt dabei auf der Stelle.' },
  { type: 'dp_print', message0: '💬 zeige %1', args0: [{ type: 'input_value', name: 'TEXT' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C.control,
    tooltip: 'Schreibt einen Text oder Wert in das Protokoll.' },
  { type: 'dp_sensor', message0: '%1', args0: [
      { type: 'field_dropdown', name: 'S', options: [
        ['🔋 Akku (%)', 'bat'], ['📏 Höhe (cm)', 'h'], ['📡 Abstand zum Boden (cm)', 'tof'],
        ['⏲ Flugzeit (s)', 'time'], ['🌡 Temperatur (°C)', 'temph'], ['🧭 Drehung (Grad)', 'yaw'],
        ['↕ Neigung vorne/hinten (Grad)', 'pitch'], ['↔ Neigung links/rechts (Grad)', 'roll']] }],
    output: 'Number', colour: C.sensor, tooltip: 'Ein Messwert der Drohne.' },
  { type: 'dp_pad_mode', message0: 'Missionpad-Erkennung %1', args0: [
      { type: 'field_dropdown', name: 'ON', options: [['einschalten', 'mon'], ['ausschalten', 'moff']] }],
    previousStatement: null, nextStatement: null, colour: C.pad,
    tooltip: 'Die Drohne sucht mit der Kamera unten nach Missionpads.' },
  { type: 'dp_pad_id', message0: 'erkanntes Missionpad', output: 'Number', colour: C.pad,
    tooltip: 'Nummer des Missionpads unter der Drohne (1 bis 8), oder -1 wenn keins erkannt wird.' },
  { type: 'dp_pad_seen', message0: 'Missionpad %1 erkannt?', args0: [
      { type: 'field_dropdown', name: 'PAD', options: [['beliebiges', '0'], ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => [String(n), String(n)])] }],
    output: 'Boolean', colour: C.pad, tooltip: 'Wahr, wenn die Drohne gerade über diesem Missionpad ist.' },
  { type: 'dp_pad_go', message0: 'fliege über Missionpad %1 zu x %2 y %3 z %4 mit %5 cm/s', args0: [
      { type: 'field_dropdown', name: 'PAD', options: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [String(n), String(n)]) },
      { type: 'input_value', name: 'X', check: 'Number' }, { type: 'input_value', name: 'Y', check: 'Number' },
      { type: 'input_value', name: 'Z', check: 'Number' }, { type: 'input_value', name: 'S', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C.pad,
    tooltip: 'Fliegt zu einer Position bezogen auf das Missionpad. x 0 y 0 z 80 heißt: 80 cm genau über dem Pad.' },
  { type: 'dp_with_drone', message0: '🚁 mit Drohne %1 %2 %3', args0: [
      { type: 'field_dropdown', name: 'N', options: [1, 2, 3, 4, 5, 6].map((n) => [String(n), String(n)]) },
      { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
    previousStatement: null, nextStatement: null, colour: C.swarm,
    tooltip: 'Alle Befehle darin gelten für diese Drohne (Schwarm mit Tello EDU).' },
  { type: 'dp_parallel', message0: '⇉ gleichzeitig %1 %2 und %3 %4', args0: [
      { type: 'input_dummy' }, { type: 'input_statement', name: 'A' }, { type: 'input_dummy' }, { type: 'input_statement', name: 'B' }],
    previousStatement: null, nextStatement: null, colour: C.swarm,
    tooltip: 'Beide Teile laufen zur selben Zeit. Weiter geht es, wenn beide fertig sind.' },
]);

// ---------------------------------------------------------------- JavaScript (wird ausgeführt)
const JS = javascript.javascriptGenerator;
const Ord = javascript.Order;
const v = (b, name, def) => JS.valueToCode(b, name, Ord.NONE) || String(def);

JS.STATEMENT_PREFIX = 'await T.hl(%1);\n';
JS.INFINITE_LOOP_TRAP = 'await T.tick();\n';
JS.addReservedWords('T,_d');

const f = JS.forBlock;
f.dp_start = () => '';
f.dp_takeoff = () => 'await T.cmd(_d, "takeoff");\n';
f.dp_land = () => 'await T.cmd(_d, "land");\n';
f.dp_emergency = () => 'await T.cmd(_d, "emergency");\n';
f.dp_move = (b) => `await T.move(_d, ${JSON.stringify(b.getFieldValue('DIR'))}, ${v(b, 'CM', 50)});\n`;
f.dp_turn = (b) => `await T.turn(_d, ${JSON.stringify(b.getFieldValue('DIR'))}, ${v(b, 'DEG', 90)});\n`;
f.dp_go = (b) => `await T.go(_d, ${v(b, 'X', 0)}, ${v(b, 'Y', 0)}, ${v(b, 'Z', 0)}, ${v(b, 'S', 50)});\n`;
f.dp_curve = (b) => `await T.curve(_d, ${['X1', 'Y1', 'Z1', 'X2', 'Y2', 'Z2'].map((n) => v(b, n, 0)).join(', ')}, ${v(b, 'S', 30)});\n`;
f.dp_speed = (b) => `await T.speed(_d, ${v(b, 'S', 50)});\n`;
f.dp_flip = (b) => `await T.cmd(_d, "flip ${b.getFieldValue('DIR')}");\n`;
f.dp_photo = () => 'await T.photo(_d);\n';
f.dp_wait = (b) => `await T.wait(${v(b, 'SEC', 1)});\n`;
f.dp_print = (b) => `T.print(${JS.valueToCode(b, 'TEXT', Ord.NONE) || "''"});\n`;
f.dp_sensor = (b) => [`T.sensor(_d, ${JSON.stringify(b.getFieldValue('S'))})`, Ord.FUNCTION_CALL];
f.dp_pad_mode = (b) => `await T.cmd(_d, "${b.getFieldValue('ON')}");\n`;
f.dp_pad_id = () => ['T.sensor(_d, "mid")', Ord.FUNCTION_CALL];
f.dp_pad_seen = (b) => [`T.padSeen(_d, ${b.getFieldValue('PAD')})`, Ord.FUNCTION_CALL];
f.dp_pad_go = (b) => `await T.goPad(_d, ${v(b, 'X', 0)}, ${v(b, 'Y', 0)}, ${v(b, 'Z', 80)}, ${v(b, 'S', 40)}, ${b.getFieldValue('PAD')});\n`;
f.dp_with_drone = (b) => `await (async (_d) => {\n${JS.statementToCode(b, 'DO')}})(T.drone(${b.getFieldValue('N')}));\n`;
f.dp_parallel = (b) => `await Promise.all([\n  (async () => {\n${JS.prefixLines(JS.statementToCode(b, 'A'), '  ')}  })(),\n  (async () => {\n${JS.prefixLines(JS.statementToCode(b, 'B'), '  ')}  })(),\n]);\n`;

// Funktionen (eigene Blöcke) müssen asynchron sein, damit die Drohne darin fliegen kann.
const origCallReturn = f.procedures_callreturn;
f.procedures_callreturn = (b, g) => { const [code] = origCallReturn(b, g); return [`(await ${code})`, Ord.AWAIT]; };
f.procedures_callnoreturn = (b, g) => f.procedures_callreturn(b, g)[0] + ';\n';

// Programm erzeugen: jeder Startblock wird zu einer eigenen asynchronen Funktion, alle laufen gleichzeitig.
export function generateJS(ws) {
  JS.init(ws);
  const starts = [];
  for (const top of ws.getTopBlocks(true)) {
    if (top.type === 'dp_start') starts.push(JS.blockToCode(top));
    else if (top.type.startsWith('procedures_def')) JS.blockToCode(top);
  }
  for (const k of Object.keys(JS.definitions_)) {
    JS.definitions_[k] = JS.definitions_[k].replace(/^function /m, 'async function ');
  }
  const body = starts.map((s) => `  (async (_d) => {\n${JS.prefixLines(s, '    ')}  })(T.drone(1)),\n`).join('');
  const code = JS.finish(`await Promise.all([\n${body}]);\n`);
  return { code, startCount: starts.length };
}

// ---------------------------------------------------------------- Python (zum Anschauen und Weiterlernen mit djitellopy)
const PY = python.pythonGenerator;
const PO = python.Order;
const pv = (b, name, def) => PY.valueToCode(b, name, PO.NONE) || String(def);
const p = PY.forBlock;
const MOVE_PY = { forward: 'move_forward', back: 'move_back', left: 'move_left', right: 'move_right', up: 'move_up', down: 'move_down' };
const SENSOR_PY = { bat: 'get_battery()', h: 'get_height()', tof: 'get_distance_tof()', time: 'get_flight_time()',
  temph: 'get_highest_temperature()', yaw: 'get_yaw()', pitch: 'get_pitch()', roll: 'get_roll()' };
p.dp_start = () => '';
p.dp_takeoff = () => 'tello.takeoff()\n';
p.dp_land = () => 'tello.land()\n';
p.dp_emergency = () => 'tello.emergency()\n';
p.dp_move = (b) => `tello.${MOVE_PY[b.getFieldValue('DIR')]}(int(${pv(b, 'CM', 50)}))\n`;
p.dp_turn = (b) => `tello.${b.getFieldValue('DIR') === 'cw' ? 'rotate_clockwise' : 'rotate_counter_clockwise'}(int(${pv(b, 'DEG', 90)}))\n`;
p.dp_go = (b) => `tello.go_xyz_speed(${['X', 'Y', 'Z', 'S'].map((n) => `int(${pv(b, n, 0)})`).join(', ')})\n`;
p.dp_curve = (b) => `tello.curve_xyz_speed(${['X1', 'Y1', 'Z1', 'X2', 'Y2', 'Z2', 'S'].map((n) => `int(${pv(b, n, 0)})`).join(', ')})\n`;
p.dp_speed = (b) => `tello.set_speed(int(${pv(b, 'S', 50)}))\n`;
p.dp_flip = (b) => `tello.flip("${b.getFieldValue('DIR')}")\n`;
p.dp_photo = () => '# Foto: tello.get_frame_read().frame mit cv2.imwrite speichern\n';
p.dp_wait = (b) => { PY.definitions_.import_time = 'import time'; return `time.sleep(${pv(b, 'SEC', 1)})\n`; };
p.dp_print = (b) => `print(${PY.valueToCode(b, 'TEXT', PO.NONE) || "''"})\n`;
p.dp_sensor = (b) => [`tello.${SENSOR_PY[b.getFieldValue('S')]}`, PO.FUNCTION_CALL];
p.dp_pad_mode = (b) => (b.getFieldValue('ON') === 'mon' ? 'tello.enable_mission_pads()\ntello.set_mission_pad_detection_direction(0)\n' : 'tello.disable_mission_pads()\n');
p.dp_pad_id = () => ['tello.get_mission_pad_id()', PO.FUNCTION_CALL];
p.dp_pad_seen = (b) => [b.getFieldValue('PAD') === '0' ? '(tello.get_mission_pad_id() > 0)' : `(tello.get_mission_pad_id() == ${b.getFieldValue('PAD')})`, PO.RELATIONAL];
p.dp_pad_go = (b) => `tello.go_xyz_speed_mid(${['X', 'Y', 'Z', 'S'].map((n) => `int(${pv(b, n, 0)})`).join(', ')}, ${b.getFieldValue('PAD')})\n`;
p.dp_with_drone = (b) => `# mit Drohne ${b.getFieldValue('N')} (Schwarm: siehe djitellopy TelloSwarm)\n${PY.statementToCode(b, 'DO').replace(/^ {2}/gm, '') || 'pass\n'}`;
p.dp_parallel = (b) => `# gleichzeitig (in Python z. B. mit threading)\n${PY.statementToCode(b, 'A').replace(/^ {2}/gm, '')}${PY.statementToCode(b, 'B').replace(/^ {2}/gm, '')}`;

export function generatePython(ws) {
  PY.init(ws);
  const parts = [];
  for (const top of ws.getTopBlocks(true)) {
    if (top.type === 'dp_start') parts.push(PY.blockToCode(top));
    else if (top.type.startsWith('procedures_def')) PY.blockToCode(top);
  }
  PY.definitions_.import_tello = 'from djitellopy import Tello';
  const header = 'tello = Tello()\ntello.connect()\nprint("Akku:", tello.get_battery(), "%")\n\n';
  return PY.finish(header + (parts.join('\n') || '# Noch kein Startblock\n'));
}

// ---------------------------------------------------------------- Werkzeugkasten
const num = (n) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });
export const toolbox = {
  kind: 'categoryToolbox',
  contents: [
    { kind: 'category', name: 'Start & Flug', colour: C.flight, contents: [
      { kind: 'block', type: 'dp_start' },
      { kind: 'block', type: 'dp_takeoff' },
      { kind: 'block', type: 'dp_land' },
      { kind: 'block', type: 'dp_emergency' },
    ] },
    { kind: 'category', name: 'Bewegen', colour: C.move, contents: [
      { kind: 'block', type: 'dp_move', inputs: { CM: num(50) } },
      { kind: 'block', type: 'dp_move', fields: { DIR: 'up' }, inputs: { CM: num(50) } },
      { kind: 'block', type: 'dp_turn', inputs: { DEG: num(90) } },
      { kind: 'block', type: 'dp_speed', inputs: { S: num(50) } },
      { kind: 'block', type: 'dp_go', inputs: { X: num(100), Y: num(0), Z: num(50), S: num(50) } },
      { kind: 'block', type: 'dp_curve', inputs: { X1: num(50), Y1: num(50), Z1: num(0), X2: num(100), Y2: num(0), Z2: num(0), S: num(30) } },
    ] },
    { kind: 'category', name: 'Kunststücke', colour: C.trick, contents: [
      { kind: 'block', type: 'dp_flip' },
      { kind: 'block', type: 'dp_photo' },
    ] },
    { kind: 'category', name: 'Sensoren', colour: C.sensor, contents: [
      { kind: 'block', type: 'dp_sensor' },
      { kind: 'block', type: 'dp_sensor', fields: { S: 'h' } },
      { kind: 'block', type: 'dp_sensor', fields: { S: 'tof' } },
    ] },
    { kind: 'category', name: 'Missionpads', colour: C.pad, contents: [
      { kind: 'block', type: 'dp_pad_mode' },
      { kind: 'block', type: 'dp_pad_seen' },
      { kind: 'block', type: 'dp_pad_id' },
      { kind: 'block', type: 'dp_pad_go', inputs: { X: num(0), Y: num(0), Z: num(80), S: num(40) } },
    ] },
    { kind: 'category', name: 'Schwarm', colour: C.swarm, contents: [
      { kind: 'block', type: 'dp_with_drone' },
      { kind: 'block', type: 'dp_parallel' },
    ] },
    { kind: 'sep' },
    { kind: 'category', name: 'Steuerung', colour: C.control, contents: [
      { kind: 'block', type: 'dp_wait', inputs: { SEC: num(1) } },
      { kind: 'block', type: 'controls_repeat_ext', inputs: { TIMES: num(4) } },
      { kind: 'block', type: 'controls_whileUntil' },
      { kind: 'block', type: 'controls_for', inputs: { FROM: num(1), TO: num(5), BY: num(1) } },
      { kind: 'block', type: 'controls_if' },
      { kind: 'block', type: 'controls_if', extraState: { hasElse: true } },
      { kind: 'block', type: 'controls_flow_statements' },
      { kind: 'block', type: 'dp_print', inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Hallo!' } } } } },
    ] },
    { kind: 'category', name: 'Logik', categorystyle: 'logic_category', contents: [
      { kind: 'block', type: 'logic_compare' }, { kind: 'block', type: 'logic_operation' },
      { kind: 'block', type: 'logic_negate' }, { kind: 'block', type: 'logic_boolean' },
    ] },
    { kind: 'category', name: 'Rechnen', categorystyle: 'math_category', contents: [
      { kind: 'block', type: 'math_number', fields: { NUM: 0 } },
      { kind: 'block', type: 'math_arithmetic', inputs: { A: num(1), B: num(1) } },
      { kind: 'block', type: 'math_random_int', inputs: { FROM: num(1), TO: num(100) } },
      { kind: 'block', type: 'math_round' },
      { kind: 'block', type: 'math_modulo', inputs: { DIVIDEND: num(10), DIVISOR: num(3) } },
      { kind: 'block', type: 'text' },
      { kind: 'block', type: 'text_join' },
    ] },
    { kind: 'category', name: 'Variablen', categorystyle: 'variable_category', custom: 'VARIABLE' },
    { kind: 'category', name: 'Eigene Blöcke', categorystyle: 'procedure_category', custom: 'PROCEDURE' },
  ],
};

export const theme = Blockly.Theme.defineTheme('dropro', {
  base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: '#F5F7FB', toolboxBackgroundColour: '#FFFFFF', toolboxForegroundColour: '#1E293B',
    flyoutBackgroundColour: '#E9EEF6', flyoutOpacity: 0.97, scrollbarColour: '#CBD5E1', insertionMarkerColour: '#0EA5E9',
  },
  fontStyle: { family: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif', weight: '700', size: 12 },
});

// Beispielprogramme
export const examples = {
  quadrat: { name: 'Ein Quadrat fliegen', xml: `<xml xmlns="https://developers.google.com/blockly/xml">
<block type="dp_start" x="40" y="40"><next><block type="dp_takeoff"><next>
<block type="controls_repeat_ext"><value name="TIMES"><shadow type="math_number"><field name="NUM">4</field></shadow></value>
<statement name="DO"><block type="dp_move"><field name="DIR">forward</field><value name="CM"><shadow type="math_number"><field name="NUM">100</field></shadow></value>
<next><block type="dp_turn"><field name="DIR">cw</field><value name="DEG"><shadow type="math_number"><field name="NUM">90</field></shadow></value></block></next></block></statement>
<next><block type="dp_land"></block></next></block></next></block></next></block></xml>` },
  treppe: { name: 'Treppe nach oben', xml: `<xml xmlns="https://developers.google.com/blockly/xml">
<variables><variable>Stufe</variable></variables>
<block type="dp_start" x="40" y="40"><next><block type="dp_takeoff"><next>
<block type="controls_for"><field name="VAR">Stufe</field>
<value name="FROM"><shadow type="math_number"><field name="NUM">1</field></shadow></value>
<value name="TO"><shadow type="math_number"><field name="NUM">3</field></shadow></value>
<value name="BY"><shadow type="math_number"><field name="NUM">1</field></shadow></value>
<statement name="DO"><block type="dp_move"><field name="DIR">forward</field><value name="CM"><shadow type="math_number"><field name="NUM">60</field></shadow></value>
<next><block type="dp_move"><field name="DIR">up</field><value name="CM"><shadow type="math_number"><field name="NUM">30</field></shadow></value>
<next><block type="dp_print"><value name="TEXT"><block type="dp_sensor"><field name="S">h</field></block></value></block></next></block></next></block></statement>
<next><block type="dp_flip"><field name="DIR">b</field><next><block type="dp_land"></block></next></block></next></block></next></block></next></block></xml>` },
  pads: { name: 'Missionpads suchen', xml: `<xml xmlns="https://developers.google.com/blockly/xml">
<block type="dp_start" x="40" y="40"><next><block type="dp_pad_mode"><field name="ON">mon</field><next><block type="dp_takeoff"><next>
<block type="controls_whileUntil"><field name="MODE">UNTIL</field><value name="BOOL"><block type="dp_pad_seen"><field name="PAD">2</field></block></value>
<statement name="DO"><block type="dp_move"><field name="DIR">forward</field><value name="CM"><shadow type="math_number"><field name="NUM">50</field></shadow></value></block></statement>
<next><block type="dp_print"><value name="TEXT"><shadow type="text"><field name="TEXT">Pad 2 gefunden!</field></shadow></value>
<next><block type="dp_pad_go"><field name="PAD">2</field><value name="X"><shadow type="math_number"><field name="NUM">0</field></shadow></value><value name="Y"><shadow type="math_number"><field name="NUM">0</field></shadow></value><value name="Z"><shadow type="math_number"><field name="NUM">60</field></shadow></value><value name="S"><shadow type="math_number"><field name="NUM">40</field></shadow></value>
<next><block type="dp_land"></block></next></block></next></block></next></block></next></block></next></block></next></block></xml>` },
  schwarm: { name: 'Schwarm: zwei Drohnen', xml: `<xml xmlns="https://developers.google.com/blockly/xml">
<block type="dp_start" x="40" y="40"><next><block type="dp_parallel">
<statement name="A"><block type="dp_with_drone"><field name="N">1</field><statement name="DO"><block type="dp_takeoff"><next><block type="dp_move"><field name="DIR">up</field><value name="CM"><shadow type="math_number"><field name="NUM">50</field></shadow></value><next><block type="dp_turn"><field name="DIR">cw</field><value name="DEG"><shadow type="math_number"><field name="NUM">360</field></shadow></value><next><block type="dp_land"></block></next></block></next></block></next></block></statement></block></statement>
<statement name="B"><block type="dp_with_drone"><field name="N">2</field><statement name="DO"><block type="dp_takeoff"><next><block type="dp_move"><field name="DIR">forward</field><value name="CM"><shadow type="math_number"><field name="NUM">100</field></shadow></value><next><block type="dp_turn"><field name="DIR">ccw</field><value name="DEG"><shadow type="math_number"><field name="NUM">360</field></shadow></value><next><block type="dp_land"></block></next></block></next></block></next></block></statement></block></statement>
</block></next></block></xml>` },
};
