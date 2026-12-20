'use strict';
const byId = id => document.getElementById(id);
const ip = '192.168.20.21';
const clientIP = '192.168.10.45';
const sessions = {
    workstation: {prompt: 'trainee@ws-045:~$', lines: [], history: [], cursor: 0},
    server: {prompt: 'trainee@web-lnx-01:~$', lines: [], history: [], cursor: 0}
};
let host = 'workstation';
let active = false;
let confirmed = false;
let observed = {ping: false, http: false, status: false, journal: false};
const stages = [
    {id: 'stage-network', done: () => observed.ping && observed.http},
    {id: 'stage-service', done: () => observed.status && observed.journal},
    {id: 'stage-start', done: () => active},
    {id: 'stage-verify', done: () => confirmed}
];

const route = byId('route') && window.ITShiftRoute?.mount(byId('route'));

function setResult(text, success = false) {
    const result = byId('result');
    result.textContent = text;
    result.className = success ? 'ok' : '';
}

function renderRoute() {
    const progress = byId('progress');
    const objectives = byId('objectives');
    if (!byId('route')) {
        progress.value = Number(active) + Number(confirmed);
        objectives.textContent = 'Обязательные цели: ' + progress.value + ' из 2. Служба: ' +
            (active ? 'запущена' : 'остановлена') + '. Ответ HTTP с рабочей станции: ' +
            (confirmed ? 'подтверждён.' : 'ожидает проверки.');
        return;
    }
    const closed = stages.filter(stage => stage.done()).length;
    progress.value = closed;
    objectives.textContent = 'Закрыто этапов: ' + closed + ' из ' + stages.length + '.';
    if (route) route.update(stages.map(stage => stage.done()));
    else {
        let newlyClosed = false;
        for (const stage of stages) {
            const block = byId(stage.id);
            const done = stage.done();
            const wasDone = block.dataset.done === 'true';
            if (done && !wasDone) {
                block.open = false;
                newlyClosed = true;
            }
            block.dataset.done = String(done);
            block.querySelector('summary small').textContent = done ? '✓ Закрыт' : 'Открыт';
        }
        if (newlyClosed && closed < stages.length) {
            byId(stages.find(stage => !stage.done()).id).open = true;
        }
    }
    byId('network-status').textContent = 'Ответ ICMP: ' + (observed.ping ? 'получен' : 'ожидает проверки') +
        ' · HTTP-запрос: ' + (observed.http ? 'выполнен' : 'ожидает проверки');
    byId('service-status').textContent = 'Статус службы: ' + (observed.status ? 'проверен' : 'ожидает проверки') +
        ' · Журнал: ' + (observed.journal ? 'прочитан' : 'ожидает проверки');
    if (closed === stages.length) setResult('Заявка закрыта. Все этапы пройдены, HTTP 200 подтверждён.', true);
}

function render() {
    const session = sessions[host];
    const output = byId('output');
    byId('prompt').textContent = session.prompt;
    output.textContent = session.lines.join('\n');
    output.scrollTop = output.scrollHeight;
    byId('snapshot').hidden = !active;
    renderRoute();
}

function headers() {
    return active ? 'HTTP/1.1 200 OK\nServer: nginx\nContent-Type: text/html'
        : 'curl: (7) Failed to connect to ' + ip + ' port 80: Connection refused';
}

function execute(command) {
    if (command === 'clear') {
        sessions[host].lines.length = 0;
        return '';
    }
    if (command === 'help') return 'Откройте «Команды». Например: ping <IP>, curl -I http://<IP>, systemctl status <служба>.';
    if (command === 'hostname') return host === 'workstation' ? 'ws-045' : 'web-lnx-01';
    if (command === 'whoami') return 'trainee';
    const ping = /^ping (?:-c ?([1-9]|10) )?((?:\d{1,3}\.){3}\d{1,3})(?: -c ?([1-9]|10))?$/.exec(command);
    if (ping && !(ping[1] && ping[3]) && ping[2].split('.').every(part => Number(part) <= 255)) {
        const destination = ping[2];
        const count = Number(ping[1] || ping[3] || 4);
        const reachable = [ip, clientIP].includes(destination);
        if (host === 'workstation' && destination === ip) observed.ping = reachable;
        const replies = reachable ? Array.from({length: count}, (_, i) =>
            '64 bytes from ' + destination + ': icmp_seq=' + (i + 1) + ' ttl=63 time=1.2 ms') : [];
        return ['PING ' + destination + ' · ' + count + ' попытки', ...replies,
            count + ' packets transmitted, ' + (reachable ? count : 0) + ' received'].join('\n');
    }
    if (/^ping(?: |$)/.test(command)) return 'Используйте ping <IP> или ping -c <число от 1 до 10> <IP>. IP указан в паспорте.';
    const curl = /^curl (?:(-I|--head|-i|--include) )?(?:http:\/\/)?([^ /]+)\/?$/.exec(command);
    if (curl) {
        if (curl[2] !== ip) return 'Учебная веб-страница находится по IPv4 из паспорта сервера.';
        if (host === 'workstation') {
            observed.http = true;
            if (active && byId('route')) {
                confirmed = true;
                setResult('HTTP 200 подтверждён. Сверьте оставшиеся этапы маршрута.', true);
            }
        }
        if (!active || curl[1] === '-I' || curl[1] === '--head') return headers();
        const body = '<html><body>База знаний NETWORKS GROUP</body></html>';
        return curl[1] ? headers() + '\n\n' + body : body;
    }
    if (host === 'workstation') {
        if (/^(sudo |systemctl |journalctl )/.test(command)) {
            return 'Эта команда относится к серверу. Выберите сеанс «Linux-сервер».';
        }
    } else {
        if (/^systemctl status nginx(?:\.service)?(?: --no-pager)?$/.test(command)) {
            observed.status = true;
            return '● nginx.service — Учебная веб-служба\n   Active: ' + (active ? 'active (running)' : 'inactive (dead)');
        }
        if (/^journalctl -u nginx(?:\.service)?(?: -n 10)?(?: --no-pager)?$/.test(command)) {
            observed.journal = true;
            const stopped = '13:44:10 systemd[1]: Stopping nginx.service...\n13:44:10 systemd[1]: nginx.service: Deactivated successfully.\n13:44:10 systemd[1]: Stopped nginx.service.';
            return active ? stopped + '\n14:02:21 systemd[1]: Started nginx.service.' : stopped;
        }
        if (/^sudo systemctl start nginx(?:\.service)?$/.test(command)) {
            if (!active) {
                active = true;
                setResult('Служба запущена. Проверьте HTTP с рабочей станции.');
            }
            return '';
        }
        if (/^systemctl start nginx(?:\.service)?$/.test(command)) {
            return 'Для запуска службы нужны административные права. Сверьте команду со справочником.';
        }
    }
    return 'Команда не входит в эту модель или в ней указаны другие параметры. Сверьте сеанс, синтаксис и данные из документации.';
}

document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach(tab => {
        tab.setAttribute('aria-selected', String(tab === button));
        byId(tab.dataset.tab).hidden = tab !== button;
    });
}));

document.querySelectorAll('[data-host]').forEach(button => button.addEventListener('click', () => {
    host = button.dataset.host;
    document.querySelectorAll('[data-host]').forEach(tab => tab.setAttribute('aria-selected', String(tab === button)));
    byId('cmd').value = '';
    render();
}));

byId('terminal-form').addEventListener('submit', event => {
    event.preventDefault();
    const input = byId('cmd');
    const command = input.value.trim().replace(/\s+/g, ' ');
    if (!command) return;
    const session = sessions[host];
    session.history.push(command);
    session.cursor = session.history.length;
    session.lines.push(session.prompt + ' ' + command);
    const answer = execute(command);
    if (answer) session.lines.push(answer, '');
    input.value = '';
    render();
});

byId('cmd').addEventListener('keydown', event => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const session = sessions[host];
    const direction = event.key === 'ArrowUp' ? -1 : 1;
    session.cursor = Math.max(0, Math.min(session.history.length, session.cursor + direction));
    event.currentTarget.value = session.history[session.cursor] || '';
});

byId('check').addEventListener('click', () => {
    confirmed = active;
    if (!confirmed) {
        setResult('HTTP ещё не отвечает. Проверьте состояние веб-службы на сервере.');
    } else if (byId('route')) {
        setResult('HTTP 200 подтверждён. Сверьте оставшиеся этапы маршрута.', true);
    } else {
        setResult('Заявка закрыта. Служба запущена, HTTP 200 подтверждён с рабочей станции.', true);
    }
    render();
});

byId('reset').addEventListener('click', () => {
    active = false;
    confirmed = false;
    observed = {ping: false, http: false, status: false, journal: false};
    if (route) route.reset();
    else {
        for (const [index, stage] of stages.entries()) {
            const block = byId(stage.id);
            if (block) block.open = index === 0;
        }
    }
    Object.values(sessions).forEach(session => {
        session.lines.length = 0;
        session.history.length = 0;
        session.cursor = 0;
    });
    setResult('');
    document.querySelector('[data-tab="terminal"]').click();
    document.querySelector('[data-host="workstation"]').click();
    render();
});
render();

