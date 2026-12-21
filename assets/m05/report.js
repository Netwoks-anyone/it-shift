(() => {
    'use strict';
    const {words} = ITShiftTerminal;
    const by = id => document.getElementById(id);
    const service = 'shift-report.service';
    const timer = 'shift-report.timer';
    const dir = '/srv/reports';
    const oldDate = '2026-12-01';
    const date = '2026-12-02';
    const name = day => 'shift-report-' + day + '.csv';
    const csv = day => 'report_date,department,processed\n' + day + ',finance,12\n' + day + ',support,9';
    const next = 'Thu 2026-12-03 06:30:00 MSK';
    let ticket, timerSeen, journalSeen, enabled, active, generated, scheduleChecked, fileChecked;
    const diagnosed = () => timerSeen && journalSeen;
    function render() {
        by('timer-check').textContent = scheduleChecked ? next : 'Ожидает проверки';
        by('file-check').textContent = fileChecked ? date + ' · прочитано из CSV' : 'Ожидает проверки';
    }

    function timerList(args) {
        if (args.length && args[0] !== timer) return '0 timers listed.';
        if (!active) return 'NEXT LEFT LAST PASSED UNIT ACTIVATES\n\n0 timers listed for this unit.';
        if (enabled) scheduleChecked = true;
        return 'NEXT                        LEFT        LAST PASSED UNIT               ACTIVATES\n' +
            next + '  23h 20min   -    -      ' + timer + ' ' + service + '\n\n1 timers listed.';
    }

    function systemctl(args, sudo) {
        const flags = new Set(args.filter(x=>['--no-pager','--full','--all','-a','--now'].includes(x)));
        const [action, unit, ...extra] = args.filter(x=>!flags.has(x));
        if (!action) return 'systemctl: specify an action, for example status or list-timers.';
        if (extra.length || unit?.startsWith('-')) return 'systemctl: unrecognized option or extra argument.';
        if (action === 'list-timers') return timerList(unit ? [unit] : []);
        if (action === 'list-unit-files') {
            return (!unit || unit===timer) ?
                'UNIT FILE           STATE     PRESET\n' + timer + '  ' + (enabled ? 'enabled ' : 'disabled') + '  disabled' :
                (unit===service ? 'UNIT FILE            STATE   PRESET\n'+service+' static  -' : '0 unit files listed.');
        }
        if (!unit) return 'Too few arguments.';
        if (![timer,service].includes(unit)) return 'Unit ' + unit + ' could not be found.';
        if (unit === timer && ['status','is-enabled','is-active'].includes(action) && !enabled && !active) timerSeen = true;
        if (action === 'is-enabled') return unit === timer ? (enabled ? 'enabled' : 'disabled') : 'static';
        if (action === 'is-active') return unit === timer && active ? 'active' : 'inactive';
        if (action === 'cat') {
            return unit === timer ? '# /etc/systemd/system/' + timer + '\n[Unit]\nDescription=Build morning report on schedule\n\n' +
                '[Timer]\nOnCalendar=*-*-* 06:30:00\nPersistent=false\n\n[Install]\nWantedBy=timers.target' :
                '# /etc/systemd/system/' + service + '\n[Unit]\nDescription=Build morning report\n\n' +
                '[Service]\nType=oneshot\nExecStart=/usr/local/bin/shift-report';
        }
        if (action === 'status') {
            if (unit === timer) {
                if (active && enabled) scheduleChecked = true;
                return (active ? '● ' : '○ ') + timer + ' - Build morning report on schedule\n' +
                    '     Loaded: loaded (/etc/systemd/system/' + timer + '; ' + (enabled ? 'enabled' : 'disabled') +
                    '; preset: disabled)\n     Active: ' + (active ? 'active (waiting)' : 'inactive (dead)') +
                    '\n    Trigger: ' + (active ? next : 'n/a') + '\n   Triggers: ● ' + service;
            }
            return '○ ' + service + ' - Build morning report\n     Loaded: loaded (/etc/systemd/system/' +
                service + '; static)\n     Active: inactive (dead)' + (generated ?
                    ' since Wed 2026-12-02 07:10:00 MSK\n    Process: 2881 ExecStart=/usr/local/bin/shift-report (code=exited, status=0/SUCCESS)' : '');
        }

        if (!['enable','start','restart'].includes(action)) return 'Unknown command verb ' + action + '.';
        if (!sudo) return 'Failed to ' + action + ' ' + unit + ': Interactive authentication required.';
        if (!ticket || !diagnosed()) return 'Сначала откройте паспорт и сопоставьте состояние таймера с журналом службы.';
        if (unit === service) {
            if (action !== 'start') return 'Согласован один ручной запуск службы. Для расписания используйте таймер.';
            if (generated) return 'Файл за текущий день уже выпущен. Повторный запуск в рамках заявки не требуется.';
            generated = true;
            return '';
        }
        if (action === 'enable') {
            const changed = !enabled;
            enabled = true;
            if (flags.has('--now')) active = true;
            return changed ? 'Created symlink /etc/systemd/system/timers.target.wants/' + timer + ' → /etc/systemd/system/' + timer + '.' : '';
        }
        active = true;
        return '';
    }

    function journal(args) {
        let unit;
        let lines = 10;
        for (let i=0;i<args.length;i++) {
            const token = args[i];
            if (token === '--no-pager') continue;
            if (token === '-u' || token === '--unit') unit = args[++i];
            else if (token.startsWith('--unit=')) unit = token.slice(7);
            else if (token === '-n' || token === '--lines') lines = Number(args[++i]);
            else if (/^-n\d+$/.test(token)) lines = Number(token.slice(2));
            else if (token.startsWith('--lines=')) lines = Number(token.slice(8));
            else return 'journalctl: unrecognized option ' + token;
        }
        if (!Number.isInteger(lines) || lines < 1) return 'journalctl: failed to parse lines specification';
        if (unit !== service && unit !== timer) return '-- No entries --';
        if (unit === timer) return active ? 'Dec 02 07:10:00 rpt-srv-01 systemd[1]: Started '+timer+' - Build morning report on schedule.' : '-- No entries --';
        journalSeen = true;
        const log = [
            'Dec 01 06:30:00 rpt-srv-01 systemd[1]: Starting '+service+' - Build morning report...',
            'Dec 01 06:30:00 rpt-srv-01 shift-report[2190]: wrote '+dir+'/'+name(oldDate),
            'Dec 01 06:30:00 rpt-srv-01 systemd[1]: Finished '+service+' - Build morning report.'
        ];
        if (generated) log.push(
            'Dec 02 07:10:00 rpt-srv-01 systemd[1]: Starting '+service+' - Build morning report...',
            'Dec 02 07:10:00 rpt-srv-01 shift-report[2881]: wrote '+dir+'/'+name(date),
            'Dec 02 07:10:00 rpt-srv-01 systemd[1]: Finished '+service+' - Build morning report.'
        );
        return log.slice(-lines).join('\n');
    }

    function files(verb,args) {
        const days = generated ? [oldDate,date] : [oldDate];
        let long = false, lines = 10, path;
        for (let i=0;i<args.length;i++) {
            const arg = args[i];
            if (arg === '--') continue;
            if (verb === 'ls' && /^-[lh]+$/.test(arg)) long ||= arg.includes('l');
            else if (verb === 'head' && (arg === '-n' || arg === '--lines')) lines = Number(args[++i]);
            else if (verb === 'head' && /^-n?\d+$/.test(arg)) lines = Number(arg.replace(/^-n?/, ''));
            else if (verb === 'head' && arg.startsWith('--lines=')) lines = Number(arg.slice(8));
            else if (!arg.startsWith('-') && path === undefined) path = arg.replace(/\/$/, '');
            else return verb + ': unrecognized option or additional path: ' + arg;
        }
        const selected = days.find(day => path === dir + '/' + name(day));
        if (verb !== 'ls') {
            if (!selected) return verb + ": cannot open '" + (path || '') + "' for reading: No such file or directory";
            if (!Number.isInteger(lines) || lines < 1) return 'head: invalid number of lines';
            if (selected === date && (verb==='cat' || lines>=2)) fileChecked = true;
            return csv(selected).split('\n').slice(0,verb==='cat' ? 3 : lines).join('\n');
        }
        if (!path) return 'reports-notes.txt';
        if (path !== dir && !selected) return "ls: cannot access '" + path + "': No such file or directory";
        return (selected ? [selected] : days).map(day => {
            if (!long) return name(day);
            const size = new TextEncoder().encode(csv(day) + '\n').length;
            return '-rw-r----- 1 report reports ' + size + (day === date ? ' Dec  2 07:10 ' : ' Dec  1 06:30 ') + name(day);
        }).join('\n');
    }

    function execute(line) {
        const args = words(line);
        if (!args) return 'bash: строка содержит незакрытую кавычку';
        const sudo = args[0] === 'sudo';
        if (sudo) args.shift();
        const verb = args.shift();
        let result;
        if (verb === 'systemctl') result = systemctl(args,sudo);
        else if (verb === 'journalctl') result = journal(args);
        else if (['ls','head','cat'].includes(verb)) result = files(verb,args);
        else if (verb === 'hostname') result = 'rpt-srv-01';
        else if (verb === 'pwd') result = '/home/trainee';
        else if (verb === 'date') result = 'Wed Dec  2 07:10:00 MSK 2026';
        else if (verb === 'help') result = 'Поддерживаемые команды перечислены во вкладке «Команды».';
        else result = 'bash: ' + (verb || 'sudo') + ': command not found';
        render();
        return result;
    }

    const refresh = ITShiftModule4.setup({
        initialHost:'server',prompts:{server:'trainee@rpt-srv-01:~$'},execute,
        stages:()=>[ticket,diagnosed(),enabled && active && generated,scheduleChecked && fileChecked],
        completion:'Заявка закрыта. CSV за 2 декабря проверен, таймер запланирован на завтра в 06:30.',
        resetState() {
            ticket = timerSeen = journalSeen = enabled = active = generated = scheduleChecked = fileChecked = false;
            by('open-ticket').setAttribute('aria-expanded','false');
            by('case-data').hidden = true;
            render();
        }
    });
    by('open-ticket').addEventListener('click',()=>{
        ticket = true;
        by('case-data').hidden = false;
        by('open-ticket').setAttribute('aria-expanded','true');
        refresh();
    });
})();