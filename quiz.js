import {questions} from './questions.js?v=lan2';
const $ = (id) => document.getElementById(id);
const byId = Object.fromEntries(questions.map(q => [q.id, q]));
const key = 'pb2-lan-quiz.v2';
const el = (name, text, cls) => {
  const node = document.createElement(name);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const normalize = (v) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[’‘]/g, "'").trim().replace(/[.!?]+$/, '').replace(/\s*\.\s*/g, '.').replace(/\s+/g, ' ');
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
let record = null;
let shouldSave = true;
let storageLoaded = false;
function save() {
  try { localStorage.setItem(key, JSON.stringify(record)); } catch { shouldSave = false; }
  storageNote();
}
function storageNote() {
  $('storage-note').textContent = shouldSave ? 'Progression enregistrée dans ce navigateur, sans compte.' : 'Enregistrement indisponible. Garde la page ouverte pour ne pas perdre ta progression.';
}
function load() {
  try {
    const candidate = JSON.parse(localStorage.getItem(key));
    if (candidate && Array.isArray(candidate.queue) && candidate.stats &&
        Object.keys(candidate.stats).length === questions.length &&
        questions.every(({id}) => candidate.stats[id] && typeof candidate.stats[id].done === 'boolean' &&
          typeof candidate.stats[id].missed === 'boolean' && Number.isInteger(candidate.stats[id].streak)) &&
        candidate.queue.every(id => byId[id] && !candidate.stats[id].done) &&
        candidate.queue.length === new Set(candidate.queue).size &&
        candidate.queue.length === questions.filter(q => !candidate.stats[q.id].done).length) {
      record = candidate;
      storageLoaded = true;
    }
  } catch { /* Start a new session if nothing valid can be restored. */ }
}
function begin() {
  const queue = storageLoaded ? shuffle(questions.map(q => q.id)) : questions.map(q => q.id);
  record = {queue, stats: Object.fromEntries(questions.map(q => [q.id, {done:false, missed:false, streak:0}]))};
  storageLoaded = true;
  save();
  openSession();
}
const visuals = {
  switch: ['switch.jpg', 'Boîtier à plusieurs ports identiques avec deux câbles branchés'],
  router: ['router.jpg', 'Boîtier à deux antennes et voyants en façade'],
  cable: ['cable.jpg', 'Câble bleu avec une petite fiche transparente'],
  server: ['server.jpg', 'Plusieurs machines dans une baie, reliées par des câbles']
};
function showVisual(name) {
  const root = $('visual');
  root.replaceChildren();
  if (name === 'case') {
    const list = el('ul', '', 'config');
    for (const [device, ip] of [['Serveur','192.168.1.254'],['Poste de référence','192.168.1.12'],['Nouveau poste','192.168.2.33']]) {
      const li = el('li');
      li.append(el('b', device), el('br'), el('code', ip)); list.append(li);
    }
    root.append(el('p', 'Même masque pour les trois appareils : 255.255.255.0.'), list);
  } else if (visuals[name]) {
    const [src, alt] = visuals[name];
    const fig = el('figure', '', 'quiz-photo');
    const pic = el('img'); pic.src = `assets/${src}`; pic.alt = alt;
    fig.append(pic); root.append(fig);
  }
}
function focusOn(node) {
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'nearest', behavior:'instant'});
}
function render() {
  const total = questions.length, mastered = total - record.queue.length;
  $('progress-label').textContent = `${mastered} sur ${total} validées`;
  $('remaining').textContent = `${record.queue.length} à faire`;
  $('progress').max = total; $('progress').value = mastered;
  $('summary').hidden = true;
  $('card').hidden = false;
  $('feedback').replaceChildren(); $('feedback').hidden = true; $('next').hidden = true;
  $('next').textContent = 'Continuer';
  $('validation').textContent = ''; $('answer').hidden = false; $('fields').replaceChildren();
  if (!record.queue.length) {
    $('card').hidden = true;
    const errors = questions.filter(q => record.stats[q.id].missed);
    const heading = el('h3', 'Parcours terminé !'); heading.tabIndex = -1;
    $('summary').replaceChildren(heading,
      el('p', `Tu as validé les ${total} questions. Chaque question ratée a ensuite été réussie deux fois de suite.`),
      el('p', `Questions avec une erreur au premier essai : ${errors.length} sur ${total}.`, 'first-score'),
      el('p', 'Pour vérifier que tu sais expliquer le cours, essaie de redessiner le réseau et de raconter comment tu ferais le test dans Filius, sans regarder la fiche.'));
    $('summary').hidden = false; focusOn(heading); return;
  }
  const q = byId[record.queue[0]];
  $('topic').textContent = q.topic;
  $('kind').textContent = (record.stats[q.id].missed ? 'À revoir · ' : '') + (q.choices ? 'QCM' : 'Texte à trous');
  $('prompt').textContent = q.prompt;
  showVisual(q.visual);
  if (q.choices) {
    const fieldset = el('fieldset'); fieldset.append(el('legend', 'Choisis une réponse.'));
    for (const i of shuffle(q.choices.map((_, i) => i))) {
      const label = el('label', '', 'choice');
      const radio = el('input'); radio.type = 'radio'; radio.name = 'choice'; radio.value = String(i);
      label.append(radio, el('span', q.choices[i])); fieldset.append(label);
    }
    $('fields').append(fieldset);
  } else {
    const label = el('label', 'Ta réponse', 'field-label'); label.htmlFor = 'blank';
    const input = el('input'); input.id = 'blank'; input.name = 'blank'; input.type = 'text';
    input.setAttribute('aria-describedby', 'prompt'); input.autocomplete = 'off';
    input.autocapitalize = 'off'; input.spellcheck = false; input.enterKeyHint = 'done'; input.maxLength = 100;
    $('fields').append(label, input);
  }
  focusOn($('prompt'));
}
function openSession() {
  $('quiz-intro').hidden = true; $('session').hidden = false;
  storageNote(); render();
}
$('answer').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('answer').hidden || !record?.queue.length) return;
  const id = record.queue[0], q = byId[id], f = new FormData(e.currentTarget);
  const submitted = q.choices ? f.get('choice') : f.get('blank')?.trim();
  if (!submitted) {
    $('validation').textContent = q.choices ? 'Choisis une réponse avant de valider.' : 'Tape ta réponse avant de valider.';
    $('fields').querySelector('input')?.focus(); return;
  }
  const correct = q.choices ? submitted === '0' : q.accepted.some(a => normalize(a) === normalize(submitted));
  const stats = record.stats[id];
  record.queue.shift();
  if (correct) {
    stats.streak++;
    stats.done = !stats.missed || stats.streak >= 2;
  } else {
    stats.missed = true; stats.streak = 0;
  }
  if (!stats.done) record.queue.push(id);
  save();
  const fb = $('feedback');
  fb.className = correct ? 'feedback is-right' : 'feedback is-wrong';
  const message = correct ? (stats.done ? 'Bonne réponse. Question validée !' : 'Bonne réponse. Encore une réussite à la prochaine reprise pour valider.') : 'Pas encore. Cette question reviendra.';
  fb.append(el('strong', message));
  if (!correct) fb.append(el('p', `Ta réponse : ${q.choices ? q.choices[Number(submitted)] : submitted}`),
    el('p', `Réponse attendue : ${q.choices ? q.choices[0] : q.accepted[0]}`));
  fb.append(el('p', q.why));
  $('answer').hidden = true; fb.hidden = false; $('next').hidden = false;
  if (record.queue.length === 1 && record.queue[0] === id) {
    $('next').textContent = 'Masquer le corrigé et réessayer';
    fb.append(el('p', 'C’est la dernière question à reprendre. Masque le corrigé et réponds de mémoire, quand tu es prêt.'));
  } else if (!record.queue.length) $('next').textContent = 'Voir mon bilan';
  focusOn(fb);
});
$('next').addEventListener('click', render);
$('start').addEventListener('click', () => record ? openSession() : begin());
$('restart').addEventListener('click', () => {
  if (window.confirm('Recommencer effacera ta progression sur cet appareil. Continuer ?')) begin();
});
load();
if (record) $('start').textContent = record.queue.length ? 'Reprendre le quiz' : 'Voir mon bilan';
$('start').hidden = false;
