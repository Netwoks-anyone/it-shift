'use strict';
const byId = id => document.getElementById(id);
const client = '192.168.10.25';
const dns = '192.168.20.53';
const portal = '192.168.20.10';
const docs = '192.168.20.22';
const portalName = 'portal.networks.local';

const dnsPacket = (number, time, name, id, answer) => ({
    number, time, protocol: 'DNS', src: answer ? dns : client, dst: answer ? client : dns,
    info: (answer ? 'Ответ A · ' : 'Запрос A · ') + name,
    detail: 'UDP · ' + (answer ? '53 → 54010' : '54010 → 53') + '\nID транзакции: ' + id +
        '\nИмя: ' + name + (answer ? '\nКод ответа: NOERROR\nЗапись A: ' + answer : '')
});
const tcpPacket = (number, time, destination, kind, fromServer = false, clientPort = 51618) => ({
    number, time, protocol: 'TCP', src: fromServer ? destination : client, dst: fromServer ? client : destination,
    srcPort: fromServer ? 443 : clientPort, dstPort: fromServer ? clientPort : 443,
    syn: kind !== 'ACK', ack: kind !== 'SYN',
    info: kind + (destination === portal ? ' · портал' : ' · сервер документов'),
    detail: 'Флаги: ' + kind + '\nПорт источника: ' + (fromServer ? 443 : clientPort) +
        '\nПорт назначения: ' + (fromServer ? clientPort : 443) +
        '\nНомер последовательности: ' + (kind === 'ACK' ? '1' : '0') + '\nДлина данных TCP: 0'
});
const incident = [
    dnsPacket(1, '0.000', portalName, '0x2101'),
    dnsPacket(2, '0.004', portalName, '0x2101', portal),
    tcpPacket(3, '0.016', portal, 'SYN'),
    dnsPacket(4, '0.226', 'docs.networks.local', '0x2102'),
    dnsPacket(5, '0.229', 'docs.networks.local', '0x2102', docs),
    tcpPacket(6, '0.243', docs, 'SYN', false, 51619),
    tcpPacket(7, '0.247', docs, 'SYN-ACK', true, 51619),
    tcpPacket(8, '0.248', docs, 'ACK', false, 51619),
    tcpPacket(9, '1.018', portal, 'SYN'),
    {number: 10, time: '1.535', protocol: 'ICMP', src: client, dst: '192.168.10.1', info: 'Echo Request · офисный шлюз', detail: 'ICMP Echo Request. Пакет не относится к соединению с порталом.'},
    {number: 11, time: '1.537', protocol: 'ICMP', src: '192.168.10.1', dst: client, info: 'Echo Reply · офисный шлюз', detail: 'ICMP Echo Reply. Пакет не относится к соединению с порталом.'},
    tcpPacket(12, '3.022', portal, 'SYN')
];
const baseline = [
    dnsPacket(1, '0.000', portalName, '0x1944'),
    dnsPacket(2, '0.003', portalName, '0x1944', portal),
    tcpPacket(3, '0.013', portal, 'SYN', false, 51004),
    tcpPacket(4, '0.019', portal, 'SYN-ACK', true, 51004),
    tcpPacket(5, '0.020', portal, 'ACK', false, 51004)
];
let trace = 'incident';
let activeFilter = '';

function filterClause(clause) {
    const protocol = clause.toUpperCase();
    if (['DNS', 'TCP', 'ICMP'].includes(protocol)) return packet => packet.protocol === protocol;
    if (protocol === 'UDP') return packet => packet.protocol === 'DNS';
    const match = /^(ip\.addr|tcp\.port|frame\.number|tcp\.flags\.syn|tcp\.flags\.ack)\s*==\s*(\S+)$/.exec(clause);
    if (!match) throw new Error('Фильтр не поддерживается.');
    const [, field, value] = match;
    if (field === 'ip.addr') {
        if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(value) || value.split('.').some(part => Number(part) > 255)) throw new Error('Укажите IPv4, например 192.0.2.20.');
        return packet => packet.src === value || packet.dst === value;
    }
    if (!/^\d+$/.test(value)) throw new Error('Укажите целое число.');
    const numeric = Number(value);
    if (field === 'frame.number') return packet => packet.number === numeric;
    if (field === 'tcp.port') return packet => packet.protocol === 'TCP' && (packet.srcPort === numeric || packet.dstPort === numeric);
    if (numeric !== 0 && numeric !== 1) throw new Error('Для флага TCP используйте 0 или 1.');
    return packet => packet.protocol === 'TCP' && Number(field.endsWith('.syn') ? packet.syn : packet.ack) === numeric;
}

function render() {
    const frames = trace === 'incident' ? incident : baseline;
    const clauses = activeFilter ? activeFilter.split('&&').map(value => filterClause(value.trim())) : [];
    const visible = frames.filter(packet => clauses.every(matches => matches(packet)));
    const rows = byId('packets');
    rows.replaceChildren();
    byId('packet-detail').textContent = 'Выберите событие в списке.';
    byId('trace-description').textContent = trace === 'incident' ?
        'Запись с компьютера Елены. Окно наблюдения: 0–4 секунды.' : 'Отдельный учебный фрагмент с успешным TCP-рукопожатием.';
    byId('filter-state').textContent = 'Показано ' + visible.length + ' из ' + frames.length + (activeFilter ? ' · фильтр: ' + activeFilter : '.');
    for (const packet of visible) {
        const row = rows.insertRow();
        row.insertCell().textContent = packet.number;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.frame = packet.number;
        button.setAttribute('aria-pressed', 'false');
        button.textContent = packet.time + ' с · ' + packet.protocol + ' · ' + packet.info;
        button.addEventListener('click', () => {
            rows.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
            byId('packet-detail').textContent = 'Кадр ' + packet.number + '\nИсточник: ' + packet.src +
                '\nНазначение: ' + packet.dst + '\n' + packet.detail;
        });
        row.insertCell().append(button);
    }
}

document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach(tab => {
        tab.setAttribute('aria-selected', String(tab === button));
        byId(tab.dataset.tab).hidden = tab !== button;
    });
}));
document.querySelectorAll('[data-trace]').forEach(button => button.addEventListener('click', () => {
    trace = button.dataset.trace;
    document.querySelectorAll('[data-trace]').forEach(tab => tab.setAttribute('aria-selected', String(tab === button)));
    activeFilter = '';
    byId('expression').value = '';
    render();
}));
byId('filter-form').addEventListener('submit', event => {
    event.preventDefault();
    const requested = byId('expression').value.trim().toLowerCase();
    if (requested) {
        try {
            requested.split('&&').forEach(clause => filterClause(clause.trim()));
        } catch (error) {
            byId('filter-state').textContent = error.message + ' Предыдущая выборка сохранена. Откройте справочник для подсказки.';
            return;
        }
    }
    activeFilter = requested;
    render();
});
byId('clear-filter').addEventListener('click', () => {
    byId('expression').value = '';
    activeFilter = '';
    render();
});

const stages = [
    {key: 'dns', input: 'dns-frame', expected: 2, hint: 'Откройте DNS-ответ для имени портала и сверьте номер кадра.'},
    {key: 'tcp', input: 'last-syn', expected: 12, hint: 'Найдите последний SYN именно к порталу в захвате «Инцидент».'},
    {key: 'conclusion', input: 'conclusion', expected: 'no-reply', hint: 'Выберите вывод, подтверждённый захватом в этой точке записи.'}
];
const stageStatus = new Map();
const route = byId('route') && window.ITShiftRoute?.mount(byId('route'));
const stageLabels = {pending: 'Ожидает проверки', retry: 'Нужна проверка', done: '✓ Закрыт'};

function renderProgress() {
    route?.update(stages.map(stage => stageStatus.get(stage.key)));
    const count = stages.filter(stage => stageStatus.get(stage.key) === 'done').length;
    byId('progress').value = count;
    byId('objectives').textContent = 'Закрыто этапов: ' + count + ' из ' + stages.length + '.';
    const closed = count === stages.length;
    byId('report-state').className = closed ? 'ok' : '';
    const retry = stages.filter(stage => stageStatus.get(stage.key) === 'retry');
    byId('report-state').textContent = closed ? 'Заявка закрыта. Все три этапа пройдены.'
        : byId('stage-dns') && retry.length ? 'Сверьтесь с подсказками в открытых этапах.'
        : retry.map(stage => stage.hint).join(' ');
}

function updateStage(stage, status) {
    stageStatus.set(stage.key, status);
    const block = byId('stage-' + stage.key);
    const routeButton = document.querySelector('[data-open-stage="' + stage.key + '"]');
    if (block) {
        block.dataset.state = status;
        block.querySelector('summary small').textContent = stageLabels[status];
        block.open = status !== 'done';
        byId('feedback-' + stage.key).textContent = status === 'retry' ? stage.hint : '';
    }
    const oldLabel = routeButton?.querySelector('small');
    if (oldLabel) {
        routeButton.dataset.state = status;
        oldLabel.textContent = stageLabels[status];
    }
}

function verifyStage(stage) {
    const field = byId(stage.input);
    const answer = typeof stage.expected === 'number' ? Number(field.value) : field.value;
    updateStage(stage, field.validity.valid && answer === stage.expected ? 'done' : 'retry');
}

for (const stage of stages) {
    updateStage(stage, 'pending');
    const block = byId('stage-' + stage.key);
    const check = document.querySelector('[data-check-stage="' + stage.key + '"]');
    check?.addEventListener('click', () => {
        verifyStage(stage);
        renderProgress();
        if (stageStatus.get(stage.key) === 'done') block.querySelector('summary').focus({preventScroll: true});
    });
    document.querySelector('[data-open-stage="' + stage.key + '"]')?.addEventListener('click', () => {
        document.querySelector('[data-tab="report"]').click();
        block.open = true;
        block.querySelector('summary').focus();
    });
    byId(stage.input).addEventListener('input', () => {
        updateStage(stage, 'pending');
        renderProgress();
    });
}

byId('report-form').addEventListener('submit', event => {
    event.preventDefault();
    stages.forEach(verifyStage);
    renderProgress();
});
byId('reset-report').addEventListener('click', () => {
    byId('report-form').reset();
    route?.reset();
    stages.forEach(stage => updateStage(stage, 'pending'));
    renderProgress();
});
renderProgress();
render();

