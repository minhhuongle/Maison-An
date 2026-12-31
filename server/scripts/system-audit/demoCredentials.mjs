export function readDemoCredentials(markdown) {
  const rows = [];
  for (const line of markdown.split(/\r?\n/)) {
    const [, type, label, email, password] = line.split('|').map((part) => part.trim());
    if (!email || !password || !/^[a-z0-9.-]+@(?:example\.com|maisonan\.vn)$/.test(email)) continue;
    if (!/^(?:Nhân sự|Khách)$/.test(type) || !/^[\w-]+$/.test(password) ||
        rows.some((row) => row.email === email)) throw new Error('Tệp đăng nhập demo có dòng không hợp lệ.');
    rows.push({ type, label, email, password });
  }
  if (!rows.length) throw new Error('Tệp đăng nhập demo chưa có tài khoản.');
  return rows;
}

export function renderDemoCredentials(rows) {
  return ['# Tài khoản demo cục bộ', '',
    'Nhân sự đăng nhập tại http://localhost:14602/login. Khách đăng nhập tại http://localhost:14602/aurelia-saigon.',
    'Chỉ dùng các mật khẩu mẫu này với SQLite demo trong .audit-demo. Giữ tệp này trên máy cá nhân.', '',
    '| Cổng | Vai trò / kịch bản | Email | Mật khẩu |', '| --- | --- | --- | --- |',
    ...rows.map((row) => `| ${row.type} | ${row.label.replaceAll('|', '/')} | ${row.email} | ${row.password} |`), ''].join('\n');
}

