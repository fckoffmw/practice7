import fs from 'node:fs';
import { marked } from 'marked';
import sanitize from 'sanitize-html';

const env = process.env;
const event = JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
const issuePath = `repos/${env.GITHUB_REPOSITORY}/issues/${event.issue.number}`;
const latest = await fetch(`${env.GITHUB_API_URL}/${issuePath}`, {
  headers: {Authorization: `Bearer ${env.GH_TOKEN}`}
});
if (!latest.ok) throw Error(`GitHub: HTTP ${latest.status}`);
const issue = await latest.json();
const book = Number(env.BOOKSTACK_BOOK_ID);
if (!Number.isSafeInteger(book) || book <= 0) throw Error('Проверьте ID книги');
const api = env.BOOKSTACK_URL.replace(/\/$/, '') + '/api/pages';
async function request(url, method = 'GET', data) {
  const res = await fetch(url, {
    method, redirect: 'error',
    headers: {Authorization: `Token ${env.BOOKSTACK_API_ID}:${env.BOOKSTACK_API_SECRET}`, 'Content-Type': 'application/json'},
    body: data && JSON.stringify(data)
  });
  if (!res.ok) throw Error(`BookStack: ${method} HTTP ${res.status}`);
  return {status: res.status, value: await res.json()};
}
const prefix = `[${env.GITHUB_REPOSITORY}#${issue.number}] `;
const params = new URLSearchParams({'filter[book_id:eq]': String(book), 'filter[name:like]': prefix+'%', count:'100'});
const pages = (await request(api+'?'+params)).value.data.filter(p => p.name.startsWith(prefix));
if (pages.length > 1) throw Error('Обнаружены дубликаты статьи');
if (!pages.length && !issue.title.startsWith('[KCS]')) process.exit(0);
const status = issue.state === 'closed' ? 'Закрыто' : 'Открыто';
const url = new URL(issue.html_url);
const body = sanitize(marked.parse(issue.body || ''), {allowedTags:['p','h1','h2','h3','ul','ol','li','pre','code','a','strong','em','blockquote','br'],allowedAttributes:{a:['href']},allowedSchemes:['https','http']});
const html = `<p><strong>${status}</strong> · <a href="${url.href}">Исходная задача #${issue.number}</a></p>${body}`;
const data = {name:(prefix+issue.title.replace(/^\[KCS\]\s*/, '')).slice(0,250), html};
const page = pages[0];
const result = page ? await request(api+'/'+page.id,'PUT',data) : await request(api,'POST',{...data,book_id:book});
console.log(`${page?'PUT':'POST'} ${result.status}; page=${result.value.id}; ${status}`);
