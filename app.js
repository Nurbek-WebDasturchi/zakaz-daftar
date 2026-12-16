const $ = s => document.querySelector(s);
const load = k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { alert('Ma’lumot saqlanmadi: brauzer xotirasi yopiq yoki to‘lgan.'); } };

let orders = load('orders'), notes = load('notes'), tab = 'add', back = 'active', editId = null;
const form = $('#orderForm');

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const icon = name => el('i', `bi bi-${name}`);
const btn = (name, text, fn) => { const b = el('button', 'b'); b.append(icon(name), ` ${text}`); b.type = 'button'; b.onclick = fn; return b; };
const fmt = d => new Date(d).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

// Holat: vaqtida yopilsa yashil; kech yopilsa, bajarilmasa yoki muddati o‘tsa qizil
function status(o) {
  if (o.failed) return ['failed', 'red', 'Bajarilmadi'];
  if (o.doneAt) return o.doneAt <= new Date(o.deadline).getTime()
    ? ['done', 'green', 'Muvaffaqiyatli topshirildi']
    : ['failed', 'red', 'Kech topshirildi'];
  const left = new Date(o.deadline) - Date.now();
  if (left < 0) return ['failed', 'red', 'Muddati o‘tdi'];
  const h = Math.floor(left / 36e5);
  return ['active', '', h >= 24 ? `${Math.floor(h / 24)} kun qoldi` : h ? `${h} soat qoldi` : '1 soatdan kam qoldi'];
}

function update(o, changes) { Object.assign(o, changes); save('orders', orders); render(); }

function render() {
  for (const b of document.querySelectorAll('[data-count]'))
    b.textContent = orders.filter(o => status(o)[0] === b.dataset.count).length || '';
  $('#services').replaceChildren(...[...new Set(orders.map(o => o.service))].map(s => new Option(s)));

  const shown = orders
    .filter(o => status(o)[0] === tab)
    .sort((a, b) => tab === 'active'
      ? new Date(a.deadline) - new Date(b.deadline)
      : new Date(b.deadline) - new Date(a.deadline));

  $('#list').replaceChildren(...shown.map(o => {
    const [, color, label] = status(o);
    const card = el('article', `item ${color}`);
    const head = el('div', 'head');
    head.append(el('h2', '', o.title), el('span', 'badge-s', label));
    const actions = el('div', 'actions');
    if (o.doneAt || o.failed) {
      actions.append(btn('arrow-counterclockwise', 'Qaytarish', () => update(o, { doneAt: null, failed: false })));
    } else {
      actions.append(
        btn('check-lg', 'Bajarildi', () => update(o, { doneAt: Date.now() })),
        btn('x-lg', 'Bajarilmadi', () => update(o, { failed: true })));
    }
    actions.append(
      btn('pencil', 'Tahrirlash', () => {
        back = tab;
        showTab('add');
        editId = o.id;
        for (const k of ['title', 'service', 'amount', 'deadline']) form.elements[k].value = o[k];
        $('#saveBtn').replaceChildren(icon('save'), ' O‘zgarishni saqlash');
        $('#cancelEdit').hidden = false;
        form.scrollIntoView();
      }),
      btn('trash', 'O‘chirish', () => {
        if (!confirm(`“${o.title}” zakazi o‘chirilsinmi?`)) return;
        orders = orders.filter(x => x !== o);
        if (editId === o.id) resetForm();
        save('orders', orders); render();
      }));
    const sum = el('div', 'sum', Number(o.amount).toLocaleString('ru-RU'));
    sum.append(el('small', '', ' so‘m'));
    const service = el('div', 'meta'), date = el('div', 'meta');
    service.append(icon('briefcase'), ` ${o.service}`);
    date.append(icon('calendar-event'), ` ${fmt(o.deadline)}`);
    card.append(head, sum, service, date, actions);
    return card;
  }));
  if (!shown.length) $('#list').append(el('p', 'empty', { active: 'Faol topshiriq yo‘q. “Qo‘shish” tugmasi orqali qo‘shing.', done: 'Muvaffaqiyatli topshirilgan loyiha hali yo‘q.', failed: 'Muvaffaqiyatsiz tugagan loyiha yo‘q.' }[tab]));
}

function resetForm() {
  editId = null; form.reset();
  $('#saveBtn').replaceChildren(icon('plus-lg'), ' Zakaz qo‘shish');
  $('#cancelEdit').hidden = true;
}
$('#cancelEdit').onclick = () => { resetForm(); showTab(back); };
form.onsubmit = e => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const old = orders.find(o => o.id === editId);
  if (old) Object.assign(old, data);
  const order = old || { ...data, id: Date.now(), doneAt: null, failed: false };
  if (!old) orders.push(order);
  save('orders', orders); resetForm(); showTab(status(order)[0]);
};

function renderNotes() {
  $('#noteList').replaceChildren(...notes.map(n => {
    const card = el('article', 'item');
    const actions = el('div', 'actions');
    actions.append(
      btn('pencil', 'Tahrirlash', () => {
        const area = el('textarea'); area.value = n.text; area.rows = 4;
        const ok = btn('save', 'Saqlash', () => {
          n.text = area.value.trim() || n.text;
          save('notes', notes); renderNotes();
        });
        card.replaceChildren(area, ok); area.focus();
      }),
      btn('trash', 'O‘chirish', () => {
        if (!confirm('Eslatma o‘chirilsinmi?')) return;
        notes = notes.filter(x => x !== n);
        save('notes', notes); renderNotes();
      }));
    card.append(el('div', '', n.text), el('div', 'meta', fmt(n.id)), actions);
    return card;
  }));
  if (!notes.length) $('#noteList').append(el('p', 'empty', 'Hali eslatma yo‘q. Birinchisini yozib qo‘ying.'));
}
$('#noteForm').onsubmit = e => {
  e.preventDefault();
  const text = e.target.elements.text.value.trim();
  if (!text) return;
  notes.unshift({ id: Date.now(), text });
  save('notes', notes); e.target.reset(); renderNotes();
};

function showTab(name) {
  tab = name;
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x.dataset.tab === name));
  $('#notes').hidden = name !== 'notes';
  $('#orders').hidden = name === 'notes';
  form.hidden = name !== 'add';
  $('#list').hidden = name === 'add';
  if (name !== 'notes') render();
}
document.querySelectorAll('.tab').forEach(t => t.onclick = () => {
  if (t.dataset.tab === 'add' && editId) resetForm();
  showTab(t.dataset.tab);
  scrollTo(0, 0);
});

function setTheme(mode) {
  document.documentElement.dataset.bsTheme = mode;
  $('#theme').replaceChildren(icon(mode === 'dark' ? 'sun' : 'moon-stars'), mode === 'dark' ? ' Yorug‘' : ' Tungi');
  try { localStorage.setItem('theme', mode); } catch {}
}
$('#theme').onclick = () => setTheme(document.documentElement.dataset.bsTheme === 'dark' ? 'light' : 'dark');
let saved; try { saved = localStorage.getItem('theme'); } catch {}
setTheme(saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

render(); renderNotes();
setInterval(render, 60000);
