(() => {
    'use strict';
    const byId = id => document.getElementById(id);
    const portal = 'portal.networks.local';
    const url = 'https://' + portal + '/';
    const correctAddress = '192.168.20.10';
    const oldAddress = '192.168.20.19';
    const dns = '192.168.20.53';
    const stations = {
        finance: {name:'WS-025', address:'192.168.10.25', gateway:'192.168.10.1'},
        support: {name:'WS-034', address:'192.168.30.34', gateway:'192.168.30.1'}
    };
    const hosts = Object.keys(stations);
    const response = 'HTTP/1.1 200 OK\nContent-Type: text/html; charset=utf-8';
    let reports, checkedGateway, checkedDns, checkedHttps, record, cache, verified;

    const diagnosed = () => checkedGateway && checkedDns && checkedHttps;
    const corrected = () => record === correctAddress;
    function render() {
        byId('active-record').textContent = record;
        hosts.forEach(host => {
            byId(host + '-status').textContent = verified.has(host) ? '200 OK, проверено по имени' : 'Ожидает проверки по имени';
        });
    }

    function curl(command, host) {
        const args = command.split(' ').slice(1);
        let headers = false;
        let override;
        let target;
        for (let i = 0; i < args.length; i++) {
            if (args[i] === '-I' || args[i] === '--head') {
                headers = true;
            } else if (args[i] === '--resolve') {
                override = args[++i] || '';
            } else if (!target) {
                target = args[i];
            } else {
                return 'Сверьте порядок параметров с командой во вкладке «Команды».';
            }
        }
        if (target !== url && target !== url.slice(0,-1)) return 'Проверьте HTTPS-адрес портала во вкладке «Сводка».';
        if (override !== undefined && override !== portal + ':443:' + correctAddress) {
            return 'Для проверки по IP укажите в --resolve имя портала, порт 443 и рабочий IP из паспорта.';
        }

        const address = override ? correctAddress : (cache[host] ||= record);
        const prefix = 'Станция ' + stations[host].name + ' обращается к ' + address + '.\n';
        if (address !== correctAddress) {
            const hint = corrected() ? '\nОчистите кэш DNS этой станции через ipconfig /flushdns.' : '';
            return prefix + 'curl: (28) Истекло время ожидания ответа HTTPS.' + hint;
        }
        if (override) {
            if (!corrected()) checkedHttps = true;
        } else if (corrected()) {
            verified.add(host);
            render();
        }
        return prefix + response + (headers ? '' : '\n\nВнутренний портал NETWORKS GROUP');
    }

    function execute(command, host) {
        const station = stations[host];
        const normalized = command.toLowerCase();
        if (/^curl(?:\.exe)?(?: |$)/i.test(command)) return curl(command, host);
        if (normalized === 'hostname') return station.name;
        if (['ipconfig','ipconfig /all'].includes(normalized)) {
            return station.name + '\nIPv4: ' + station.address + '\nОсновной шлюз: ' + station.gateway + '\nСервер DNS: ' + dns;
        }
        if (normalized === 'ipconfig /flushdns') {
            cache[host] = '';
            return 'Кэш DNS станции ' + station.name + ' очищен.';
        }
        const ping = /^ping (?:-[nc] [1-9]\d? )?(\S+?)(?: -[nc] [1-9]\d?)?$/.exec(normalized);
        if (ping) {
            const address = ping[1];
            if (address === station.gateway) checkedGateway = true;
            if ([station.gateway,correctAddress,dns].includes(address)) {
                return 'Ответ от ' + address + ': число байт=32 время<1мс TTL=64';
            }
            if (address === oldAddress) return 'Превышен интервал ожидания для ' + address + '.';
            return 'Для проверки укажите шлюз текущей станции или IP из паспорта портала.';
        }
        if (/^nslookup portal\.networks\.local\.?(?: 192\.168\.20\.53)?$/.test(normalized)) {
            if (!corrected()) checkedDns = true;
            return 'Сервер DNS: ' + dns + '\nИмя: ' + portal + '\nАдрес портала: ' + record;
        }
        if (normalized === 'help') return 'Откройте вкладку «Команды» для справочника и готовых примеров.';
        return 'Сверьте имя команды и параметры во вкладке «Команды».';
    }

    const refresh = ITShiftModule4.setup({
        initialHost: 'finance',
        prompts: {finance:'PS WS-025>', support:'PS WS-034>'},
        execute,
        stages: () => [reports.size === hosts.length, diagnosed(), corrected(), verified.size === hosts.length],
        completion: 'Заявка закрыта. Портал отвечает по имени из обоих отделов.',
        resetState() {
            reports = new Set();
            checkedGateway = checkedDns = checkedHttps = false;
            record = oldAddress;
            cache = {finance:oldAddress, support:oldAddress};
            verified = new Set();
            hosts.forEach(host => {
                byId(host + '-report').hidden = true;
                byId('report-' + host).setAttribute('aria-expanded','false');
            });
            byId('record-form').reset();
            byId('record-result').textContent = '';
            render();
        }
    });
    hosts.forEach(host => {
        byId('report-' + host).addEventListener('click', event => {
            const report = byId(host + '-report');
            report.hidden = !report.hidden;
            event.currentTarget.setAttribute('aria-expanded', String(!report.hidden));
            if (!report.hidden) reports.add(host);
            refresh();
        });
    });
    byId('record-form').addEventListener('submit', event => {
        event.preventDefault();
        const result = byId('record-result');
        if (reports.size !== hosts.length) {
            result.textContent = 'Сначала установите масштаб сбоя. Откройте оба обращения во вкладке «Сводка».';
            return;
        }
        if (!diagnosed()) {
            result.textContent = 'Сначала подтвердите причину. Проверьте шлюз, ответ DNS и HTTPS по рабочему адресу из паспорта.';
            return;
        }
        if (byId('address').value !== correctAddress) {
            result.textContent = 'Изменение не применено. Выбранный адрес не совпадает с рабочим IP из паспорта.';
            return;
        }
        if (corrected()) {
            result.textContent = 'Рабочий адрес уже записан. Проверьте портал по имени в обоих сеансах.';
            return;
        }
        record = correctAddress;
        result.textContent = 'Запись A обновлена. Очистите кэш и проверьте портал по имени с каждой станции.';
        render();
        refresh();
    });
})();