'use strict';
const byId = id => document.getElementById(id);
const ip = '192.168.20.21';
const sessions = {
    workstation: {prompt: 'trainee@ws-045:~$', lines: [], history: [], cursor: 0},
    server: {prompt: 'trainee@web-lnx-01:~$', lines: [], history: [], cursor: 0}
};
let host = 'workstation';
let active = false;
let confirmed = false;

function render() {
    const session = sessions[host];
    const output = byId('output');
    byId('prompt').textContent = session.prompt;
    output.textContent = session.lines.join('\n');
    output.scrollTop = output.scrollHeight;
    byId('snapshot').hidden = !active;
    byId('progress').value = Number(active) + Number(confirmed);
    byId('objectives').textContent = 'Обязательные цели: ' + byId('progress').value + ' из 2. Служба: ' +
        (active ? 'запущена' : 'остановлена') + '. Ответ HTTP с рабочей станции: ' + (confirmed ? 'подтверждён.' : 'ожидает проверки.');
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
    if (host === 'workstation') {
        if (command === 'ping -c 2 ' + ip) {
            return 'PING ' + ip + ' · 2 попытки\n64 bytes from ' + ip + ': icmp_seq=1 ttl=63 time=1.2 ms\n' +
                '64 bytes from ' + ip + ': icmp_seq=2 ttl=63 time=1.1 ms\n2 packets transmitted, 2 received';
        }
        if (command === 'curl -I http://' + ip || command === 'curl -I http://' + ip + '/') {
            return headers();
        }
        if (/^(sudo |systemctl |journalctl )/.test(command)) {
            return 'Эта команда относится к серверу. Выберите сеанс «Linux-сервер».';
        }
    } else {
        if (/^systemctl status nginx(?:\.service)?(?: --no-pager)?$/.test(command)) {
            return '● nginx.service — Учебная веб-служба\n   Active: ' + (active ? 'active (running)' : 'inactive (dead)');
        }
        if (/^journalctl -u nginx(?:\.service)?(?: -n 10)?(?: --no-pager)?$/.test(command)) {
            const stopped = '13:44:10 systemd[1]: Stopping nginx.service...\n13:44:10 systemd[1]: nginx.service: Deactivated successfully.\n13:44:10 systemd[1]: Stopped nginx.service.';
            return active ? stopped + '\n14:02:21 systemd[1]: Started nginx.service.' : stopped;
        }
        if (/^sudo systemctl start nginx(?:\.service)?$/.test(command)) {
            if (!active) {
                active = true;
                byId('result').textContent = 'Служба запущена. Проверьте HTTP с рабочей станции.';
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
    confirmed = headers().startsWith('HTTP/1.1 200');
    byId('result').className = confirmed ? 'ok' : '';
    byId('result').textContent = confirmed ? 'Заявка закрыта. Служба запущена, HTTP 200 подтверждён с рабочей станции.'
        : 'HTTP ещё не отвечает. Проверьте состояние веб-службы на сервере.';
    render();
});

byId('reset').addEventListener('click', () => {
    active = false;
    confirmed = false;
    Object.values(sessions).forEach(session => {
        session.lines.length = 0;
        session.history.length = 0;
        session.cursor = 0;
    });
    byId('result').textContent = '';
    byId('result').className = '';
    document.querySelector('[data-tab="terminal"]').click();
    document.querySelector('[data-host="workstation"]').click();
    render();
});
render();

