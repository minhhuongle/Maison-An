import './demoAccountPicker.css';

type Account = { name: string; email: string; details: string[] };

export function openDemoAccountPicker(accounts: Account[], labels: { title: string; use: string; close: string }, choose: (email: string, password: string) => void) {
  const create = <K extends keyof HTMLElementTagNameMap>(tag: K, value?: string) => {
    const element = document.createElement(tag);
    if (value) element.textContent = value;
    return element;
  };
  const dialog = create('dialog');
  dialog.className = 'demo-account-picker';
  dialog.setAttribute('aria-label', labels.title);
  const header = create('header'), title = create('h2', labels.title), close = create('button', '×');
  close.type = 'button';
  close.setAttribute('aria-label', labels.close);
  close.onclick = () => dialog.close();
  header.append(title, close);
  const list = create('ul');
  for (const account of accounts) {
    const row = create('li'), copy = create('div'), button = create('button', labels.use);
    copy.append(create('strong', account.name), create('p', account.email), create('p', account.details.filter(Boolean).join(' · ')));
    button.type = 'button';
    button.setAttribute('aria-label', `${labels.use} — ${account.name}`);
    button.onclick = () => { dialog.close(); choose(account.email, '123456'); };
    row.append(copy, button);
    list.append(row);
  }
  dialog.append(header, list);
  const focused = document.activeElement;
  dialog.addEventListener('close', () => { dialog.remove(); if (focused instanceof HTMLElement) focused.focus(); }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
