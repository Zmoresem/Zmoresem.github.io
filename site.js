// Address of the Google Apps Script web app
const API = 'https://script.google.com/macros/s/AKfycbxcPxkoxQFxXQP8KSu_QyoJvQaOMk_It9Kz0qvt1E2gKh0gSIKckgzi1mpfQTp4aQmw/exec';

// text/plain avoids a CORS preflight, which Apps Script can't answer
async function call(data) {
  const response = await fetch(API, {method: 'POST', headers: {'Content-Type': 'text/plain'}, body: JSON.stringify(data)});
  const reply = await response.json();
  if (reply.error) throw reply.error;
  return reply;
}
const problem = err => typeof err === 'string' ? err : 'That didn\'t go through. Check your connection and try again.';

// Lets the owner ban someone from the chat without accounts
let visitor = crypto.randomUUID();
try {
  visitor = localStorage.visitor ||= visitor;
} catch {} // storage is blocked: a new one each visit

for (const form of document.querySelectorAll('form[data-action]')) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button'), status = form.querySelector('[role=status]');
    const data = Object.fromEntries(new FormData(form));
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      await call({...data, important: data.important === 'on', action: form.dataset.action, visitor});
      status.textContent = form.dataset.done;
      if (form.dataset.action === 'post') {
        form.elements.text.value = '';
        form.elements.important.checked = false;
        loadChat();
      } else form.reset();
    } catch (err) {
      status.textContent = problem(err);
    }
    button.disabled = false;
  });
}

// Links in the sign-up emails open the home page with ?confirm= or ?unsubscribe=
const notice = document.getElementById('notice');
const query = new URLSearchParams(location.search);
const step = ['confirm', 'unsubscribe'].find(name => query.has(name));
if (notice && step) {
  notice.hidden = false;
  notice.textContent = 'One moment…';
  call({action: step, token: query.get(step)}).then(() => {
    notice.textContent = step === 'confirm' ? 'You\'re signed up. The next post will land in your inbox.' : 'You\'re unsubscribed and your address has been deleted.';
    history.replaceState(null, '', location.pathname);
  }, err => notice.textContent = problem(err));
}

const log = document.getElementById('chat-log');
async function loadChat() {
  const status = document.getElementById('chat-status');
  try {
    const messages = (await call({action: 'chat'})).messages.filter(m => m.id); // a row emptied in the sheet, not deleted, has no id
    const ids = new Set(messages.map(m => m.id));
    for (const item of [...log.children]) if (!ids.has(item.dataset.id)) item.remove();
    const shown = new Set([...log.children].map(item => item.dataset.id));
    const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    for (const message of messages) if (!shown.has(message.id)) log.append(bubble(message));
    if (atEnd) log.scrollTop = log.scrollHeight;
    status.textContent = messages.length ? '' : 'No messages right now. Start the conversation.';
  } catch {
    status.textContent = 'The chat can\'t load right now. It will keep trying.';
  }
}

function bubble(message) {
  const add = (parent, tag, text) => parent.appendChild(Object.assign(document.createElement(tag), {textContent: text}));
  const item = document.createElement('li');
  item.dataset.id = message.id;
  const head = add(item, 'p', '');
  add(head, 'strong', message.name);
  if (message.author) add(head, 'span', 'Author').className = 'tag';
  if (message.important) {
    item.className = 'important';
    add(head, 'span', 'Important').className = 'tag';
  }
  const time = new Date(message.time);
  add(head, 'time', time.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})).dateTime = time.toISOString();
  add(item, 'p', message.text);
  return item;
}

if (log) {
  loadChat();
  setInterval(() => document.hidden || loadChat(), 10000);
}
