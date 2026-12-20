(() => {
    'use strict';
    const byId = id => document.getElementById(id);
    let inspected, scanned, examined, moved, confirmedDisk, confirmedMetric;
    const total = 100;
    const originalUsed = 97;
    const exportSize = 24;
    const minimumFree = 20;
    const occupied = () => originalUsed - (moved ? exportSize : 0);

    function df(human, backupOnly) {
        const files = [['/dev/vdb1', occupied(), '/backup']];
        if (!backupOnly) files.push(['/dev/vdc1', 40 + (moved ? exportSize : 0), '/archive']);
        const size = value => String(human ? value + 'G' : value * 1048576).padStart(10);
        return (human ? 'Filesystem       Size       Used      Avail  Use% Mounted on' : 'Filesystem  1K-blocks       Used      Avail  Use% Mounted on') +
            '\n' + files.map(([dev,used,mount]) => dev.padEnd(12) + size(total) + size(used) +
                size(total-used) + String(used+'%').padStart(6) + ' ' + mount).join('\n');
    }

    function execute(command) {
        if (command === 'hostname') return 'bkp-srv-01';
        if (command === 'whoami') return 'trainee';
        if (command === 'help') return 'Команды просмотра и их параметры находятся во вкладке «Команды».';
        const disk = /^df( -h)?(?: (\/backup))?$/.exec(command);
        if (disk) {
            scanned = true;
            if (moved && total-occupied() >= minimumFree) confirmedDisk = true;
            return df(Boolean(disk[1]), Boolean(disk[2]));
        }
        if (/^du -h(?: (?:--max-depth=1|-d 1))? \/backup\/?$/.test(command)) {
            examined = true;
            return (moved ? '7G' : '31G') + '\t/backup/staging\n66G\t/backup/retained\n' + occupied() + 'G\t/backup';
        }
        const listing = /^ls(?: -(?:lh|hl))? \/backup\/(staging|retained)\/?$/.exec(command);
        if (listing) {
            if (listing[1] === 'retained') return '66G  backup-current.tar';
            return (moved ? '' : '24G  export-nov.tar\n') + ' 7G  export-current.tmp';
        }
        if (/^journalctl -u backup\.service(?: -n 10)?(?: --no-pager)?$/.test(command)) {
            return '16:10 backup: export-nov.tar completed, checksum verified.\n16:30 backup: export-current.tmp still writing.' +
                (moved ? '\n16:35 archive: verified export stored on /archive.' : '');
        }
        return 'В учебном сеансе доступно подмножество команд просмотра. Проверьте вкладку «Команды».';
    }

    const refresh = ITShiftModule4.setup({
        initialHost: 'server', prompts: {server: 'trainee@bkp-srv-01:~$'},
        execute,
        stages: () => [inspected, scanned && examined, moved, confirmedDisk && confirmedMetric],
        completion: 'Заявка закрыта. На /backup свободно 27 GiB, свежая метрика сняла проблему Zabbix.',
        resetState() {
            inspected = scanned = examined = moved = confirmedDisk = confirmedMetric = false;
            byId('event').hidden = byId('new-sample').hidden = true;
            byId('monitor-sample').textContent = '97% занято · 3 GiB свободно';
            byId('trigger-state').textContent = 'Проблема';
            byId('event-status').textContent = '';
            byId('move-form').reset();
            byId('move-result').textContent = '';
        }
    });
    byId('inspect').addEventListener('click', () => {
        inspected = true;
        byId('event').hidden = false;
        byId('event-status').textContent = confirmedMetric ? 'По свежей выборке порог больше не превышен.' :
            'В 16:30 занятость превысила порог. Сверьте измерение с выводом на сервере.';
        refresh();
    });
    byId('move-form').addEventListener('submit', event => {
        event.preventDefault();
        const result = byId('move-result');
        if (byId('export').value !== 'export-nov.tar') {
            result.textContent = 'Перенос не выполнен. Этот файл ещё записывается или относится к обязательным копиям.';
            return;
        }
        if (moved) {
            result.textContent = 'Экспорт уже находится на отдельном томе /archive.';
            return;
        }
        moved = true;
        result.textContent = 'Согласованный экспорт перенесён на /archive. Проверьте df и запросите свежее измерение.';
        refresh();
    });
    byId('refresh').addEventListener('click', () => {
        const used = occupied();
        confirmedMetric = moved && total-used >= minimumFree;
        byId('new-sample').hidden = !moved;
        byId('monitor-sample').textContent = used + '% занято · ' + (total-used) + ' GiB свободно';
        byId('trigger-state').textContent = used >= 95 ? 'Проблема' : 'OK';
        byId('event-status').textContent = used >= 95 ? 'Свежая выборка подтверждает превышение порога.' :
            'Получена свежая выборка. Значение ниже порога, событие восстановления зарегистрировано.';
        refresh();
    });
})();

