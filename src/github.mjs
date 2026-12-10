import { sign } from 'node:crypto';
import { readFileSync } from 'node:fs';

export class GitHub {
  constructor(config) {
    this.config = config;
  }
  async api(path, bearer, data) {
    const res = await fetch('https://api.github.com' + path, {
      method: data === undefined ? 'GET' : 'POST',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + bearer,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: data === undefined ? undefined : JSON.stringify(data),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error('GitHub request returned HTTP ' + res.status);
    return res.json();
  }
  async token() {
    if (this.cached && Date.parse(this.cached.expires_at) > Date.now() + 60000) return this.cached.token;
    const { appId, installationId, repositoryId, privateKeyFile } = this.config;
    const now = Math.floor(Date.now() / 1000);
    const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const data =
      encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode({ iat: now - 60, exp: now + 540, iss: String(appId) });
    const jwt = data + '.' + sign('RSA-SHA256', Buffer.from(data), readFileSync(privateKeyFile)).toString('base64url');
    this.cached = await this.api('/app/installations/' + installationId + '/access_tokens', jwt, {
      repository_ids: [repositoryId],
      permissions: { issues: 'write' },
    });
    return this.cached.token;
  }
  async request(path, body) {
    return this.api('/repos/' + this.config.repo + path, await this.token(), body);
  }
  async verify(issue) {
    const data = await this.request('/issues/' + issue);
    if (data.pull_request || data.number !== issue || data.state !== 'open')
      throw new Error('Expected an open story issue');
  }
  async comments(issue) {
    const result = [];
    for (let page = 1; ; page++) {
      const rows = await this.request('/issues/' + issue + '/comments?per_page=100&page=' + page);
      result.push(...rows);
      if (rows.length < 100) return result.sort((a, b) => a.id - b.id);
    }
  }
  async post(issue, marker, message, comments) {
    const footer = '<!-- qa-headless ' + marker + ' -->';
    const found = comments.find((c) => c.performed_via_github_app?.id === this.config.appId && c.body.endsWith(footer));
    if (found) return found.id;
    const created = await this.request('/issues/' + issue + '/comments', { body: message + '\n\n' + footer });
    comments.push(created);
    return created.id;
  }
}
