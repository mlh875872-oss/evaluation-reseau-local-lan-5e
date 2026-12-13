import {questions} from './questions.js?v=lan5';
const $ = (id) => document.getElementById(id);
const byId = Object.fromEntries(questions.map(q => [q.id, q]));
const key = 'pb2-lan-quiz.v2';
const newPhotoIds = ['identify-laptop', 'identify-tablet', 'identify-phone'];
const freshStats = () => ({done:false, missed:false, streak:0});
const el = (name, text, cls) => {
  const node = document.createElement(name);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const MAX_ATTEMPTS = 3;
const CORRECTION_DELAY_MS = 3000;
let unlockAt = 0, unlockTimer;
const expected = q => q.choices ? q.choices[0] : q.accepted[0];
let tiles = [], selected = [];
function mixedTiles(answer) {
  let chars = shuffle([...answer]);
  if (chars.join('') === answer && new Set(chars).size > 1) {
    const j = chars.findIndex(ch => ch !== chars[0]);
    [chars[0], chars[j]] = [chars[j], chars[0]];
  }
  return chars;
}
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
        Object.keys(candidate.stats).length === questions.length - newPhotoIds.length &&
        questions.every(({id}) => Object.hasOwn(candidate.stats, id) === !newPhotoIds.includes(id))) {
      for (const id of newPhotoIds) candidate.stats[id] = freshStats();
      candidate.queue.push(...newPhotoIds);
    }
    if (candidate && Array.isArray(candidate.queue) && candidate.stats &&
        Object.keys(candidate.stats).length === questions.length &&
        questions.every(({id}) => candidate.stats[id] && typeof candidate.stats[id].done === 'boolean' &&
          typeof candidate.stats[id].missed === 'boolean' && Number.isInteger(candidate.stats[id].streak)) &&
        candidate.queue.every(id => byId[id] && !candidate.stats[id].done) &&
        candidate.queue.length === new Set(candidate.queue).size &&
        candidate.queue.length === questions.filter(q => !candidate.stats[q.id].done).length) {
      record = candidate;
      if (!Number.isInteger(record.tries) || record.tries < 0 || record.tries >= MAX_ATTEMPTS) record.tries = 0;
      if (record.pending && (!byId[record.pending.id] || typeof record.pending.correct !== 'boolean' || typeof record.pending.submitted !== 'string')) delete record.pending;
      storageLoaded = true;
    }
  } catch { /* Start a new session if nothing valid can be restored. */ }
}
function begin() {
  const queue = storageLoaded ? shuffle(questions.map(q => q.id)) : questions.map(q => q.id);
  record = {queue, tries:0, stats: Object.fromEntries(questions.map(q => [q.id, freshStats()]))};
  storageLoaded = true;
  save();
  openSession();
}
const visuals = {
  switch: ['switch.jpg', 'Boîtier à plusieurs ports identiques avec deux câbles branchés'],
  router: ['router.jpg', 'Boîtier à deux antennes et voyants en façade'],
  cable: ['cable.jpg', 'Câble bleu avec une petite fiche transparente'],
  server: ['server.jpg', 'Plusieurs machines dans une baie, reliées par des câbles'],
  ordinateur: ['ordinateur.jpg', 'Écran ouvert et relié par une charnière à un clavier intégré'],
  tablette: ['tablette.jpg', 'Grand écran horizontal sans clavier, plus large que le crayon posé à côté'],
  telephone: ['telephone.jpg', 'Écran vertical étroit sans clavier, plus court que le crayon posé à côté']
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
  clearTimeout(unlockTimer);
  const total = questions.length, mastered = total - record.queue.length;
  $('progress-label').textContent = `${mastered} sur ${total} validées`;
  $('remaining').textContent = `${record.queue.length} à faire`;
  $('progress').max = total; $('progress').value = mastered;
  $('summary').hidden = true;
  $('card').hidden = false;
  $('feedback').replaceChildren(); $('feedback').hidden = true; $('next').hidden = true;
  $('next').textContent = 'Continuer';
  $('validation').textContent = ''; $('answer').hidden = false; $('fields').replaceChildren();
  if (!record.queue.length && !record.pending) {
    $('card').hidden = true;
    const errors = questions.filter(q => record.stats[q.id].missed);
    const heading = el('h3', 'Parcours terminé !'); heading.tabIndex = -1;
    $('summary').replaceChildren(heading,
      el('p', `Tu as validé les ${total} questions. Chaque question ratée a ensuite été réussie deux fois de suite.`),
      el('p', `Questions avec une erreur au premier essai : ${errors.length} sur ${total}.`, 'first-score'),
      el('p', 'Pour vérifier que tu sais expliquer le cours, essaie de redessiner le réseau et de raconter comment tu ferais le test dans Filius, sans regarder la fiche.'));
    $('summary').hidden = false; focusOn(heading); return;
  }
  const q = byId[record.pending?.id || record.queue[0]];
  $('topic').textContent = q.topic;
  $('kind').textContent = (record.stats[q.id].missed ? 'À revoir · ' : '') + (q.choices ? 'QCM' : 'Texte à trous');
  $('prompt').textContent = q.prompt;
  showVisual(q.visual);
  if (newPhotoIds.includes(q.id)) $('visual').firstElementChild?.classList.add('is-identification');
  if (record.pending) { showFeedback(); return; }
  updateAttempt();
  if (q.choices) {
    const fieldset = el('fieldset'); fieldset.append(el('legend', 'Choisis une réponse.'));
    for (const i of shuffle(q.choices.map((_, i) => i))) {
      const label = el('label', '', 'choice');
      const radio = el('input'); radio.type = 'radio'; radio.name = 'choice'; radio.value = String(i);
      label.append(radio, el('span', q.choices[i])); fieldset.append(label);
    }
    $('fields').append(fieldset);
  } else {
    renderTiles(q);
  }
  focusOn($('prompt'));
}
function openSession() {
  $('quiz-intro').hidden = true; $('session').hidden = false;
  storageNote(); render();
}
function updateAttempt() {
  $('attempt').textContent = `Essai ${record.tries + 1} sur ${MAX_ATTEMPTS}`;
}
function renderTiles(q) {
  tiles = mixedTiles(expected(q)); selected = [];
  const instruction = el('p', /[^a-zà-ÿ]/i.test(expected(q)) ? 'Clique sur les tuiles dans le bon ordre.' : 'Clique sur les lettres dans le bon ordre.', 'tile-instruction');
  const output = el('div', '', 'tile-output'); output.setAttribute('aria-live', 'polite');
  const bank = el('div', '', 'tile-bank'); bank.setAttribute('role', 'group'); bank.setAttribute('aria-label', 'Tuiles mélangées');
  const actions = el('div', '', 'tile-actions');
  const undo = el('button', 'Effacer la dernière', 'text-button'); undo.type = 'button';
  const clear = el('button', 'Tout effacer', 'text-button'); clear.type = 'button';
  const buttons = tiles.map((char, i) => {
    const button = el('button', char === ' ' ? '␣' : char, 'tile'); button.type = 'button';
    if (char === ' ' || char === '.') button.setAttribute('aria-label', char === ' ' ? 'Espace' : 'Point');
    button.addEventListener('click', () => {
      if (selected.includes(i)) return;
      selected.push(i); update();
      $('validation').textContent = '';
      (buttons.find((_, j) => !selected.includes(j)) || $('submit')).focus({preventScroll:true});
    });
    bank.append(button); return button;
  });
  function update() {
    output.textContent = selected.length ? selected.map(i => tiles[i]).join('') : 'Ta réponse apparaîtra ici';
    output.classList.toggle('is-empty', !selected.length);
    buttons.forEach((button, i) => button.disabled = selected.includes(i));
    undo.setAttribute('aria-disabled', String(!selected.length));
    clear.setAttribute('aria-disabled', String(!selected.length));
  }
  undo.addEventListener('click', () => { selected.pop(); update(); $('validation').textContent = ''; });
  clear.addEventListener('click', () => { selected = []; update(); $('validation').textContent = ''; });
  actions.append(undo, clear);
  $('fields').append(instruction, output, bank, actions); update();
}
function showFeedback() {
  const {id, correct, submitted} = record.pending;
  const q = byId[id], stats = record.stats[id];
  const fb = $('feedback'); fb.className = correct ? 'feedback is-right' : 'feedback is-wrong';
  const message = correct ? (stats.done ? 'Bonne réponse. Question validée !' : 'Bonne réponse. Encore une réussite la prochaine fois pour valider.') : '3 essais terminés. Cette question reviendra.';
  const answer = el('p', '', 'correction-answer');
  answer.append(el('span', 'Réponse correcte', 'correction-label'), el('strong', expected(q)));
  const why = el('p'); why.append(el('strong', 'Pourquoi ? '), document.createTextNode(q.why));
  fb.replaceChildren(el('strong', message), answer, why);
  if (!correct) fb.append(el('p', `Ta dernière réponse : ${submitted}`, 'previous-answer'));
  $('answer').hidden = true; fb.hidden = false; $('next').hidden = false;
  if (record.queue.length === 1 && record.queue[0] === id) {
    $('next').textContent = 'Masquer le corrigé et réessayer';
    fb.append(el('p', 'C’est la dernière question à reprendre. Masque le corrigé et réponds de mémoire, quand tu es prêt.'));
  } else if (!record.queue.length) $('next').textContent = 'Voir mon bilan';
  else $('next').textContent = 'Question suivante';
  const next = $('next');
  const nextLabel = next.textContent;
  next.disabled = true;
  unlockAt = performance.now() + CORRECTION_DELAY_MS;
  function updateLock() {
    const remaining = unlockAt - performance.now();
    next.disabled = remaining > 0;
    next.textContent = remaining > 0 ? `Attends ${Math.ceil(remaining / 1000)} s` : nextLabel;
    if (remaining > 0) unlockTimer = setTimeout(updateLock, remaining % 1000 || 1000);
  }
  updateLock();
  focusOn(fb);
}
$('answer').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('answer').hidden || record?.pending || !record?.queue.length) return;
  const id = record.queue[0], q = byId[id];
  const submitted = q.choices ? new FormData(e.currentTarget).get('choice') : selected.map(i => tiles[i]).join('');
  if (q.choices ? submitted === null : selected.length !== tiles.length) {
    $('validation').textContent = q.choices ? 'Choisis une réponse avant de valider.' : 'Place toutes les tuiles avant de valider.';
    return;
  }
  const correct = q.choices ? submitted === '0' : submitted === expected(q);
  const stats = record.stats[id];
  if (!correct) {
    stats.missed = true; stats.streak = 0;
    record.tries++;
    if (record.tries < MAX_ATTEMPTS) {
      save(); updateAttempt();
      if (q.choices) $('fields').querySelectorAll('input').forEach(input => { input.checked = false; });
      else renderTiles(q);
      const left = MAX_ATTEMPTS - record.tries;
      $('validation').textContent = `Pas encore. Il te reste ${left} essai${left === 1 ? '' : 's'}.`;
      focusOn($('validation')); return;
    }
  } else {
    stats.streak++;
    stats.done = !stats.missed || stats.streak >= 2;
  }
  record.queue.shift();
  if (!stats.done) record.queue.push(id);
  record.tries = 0;
  record.pending = {id, correct, submitted:q.choices ? q.choices[Number(submitted)] : submitted};
  save(); showFeedback();
});
$('next').addEventListener('click', () => {
  if (!record?.pending || $('next').disabled || performance.now() < unlockAt) return;
  delete record.pending; save(); render();
});
$('start').addEventListener('click', () => record ? openSession() : begin());
$('restart').addEventListener('click', () => {
  if (window.confirm('Recommencer effacera ta progression sur cet appareil. Continuer ?')) begin();
});
load();
if (record) $('start').textContent = (record.queue.length || record.pending) ? 'Reprendre le quiz' : 'Voir mon bilan';
$('start').hidden = false;
