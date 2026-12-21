(() => {
    'use strict';
    const {words,powerShell} = ITShiftTerminal;
    const by = id => document.getElementById(id);
    const queue = 'FIN-2F';
    const address = '192.168.20.45';
    const target = 107;
    const jobs = [
        {ID:target,DocumentName:'Budget-Q4.pdf',UserName:'NETWORKS\\anna',JobStatus:'Paused',TotalPages:3,PagesPrinted:0},
        {ID:108,DocumentName:'Invoice.pdf',UserName:'NETWORKS\\oleg',JobStatus:'Spooling',TotalPages:2,PagesPrinted:0}
    ];
    let ticket, queueSeen, jobSeen, resumed, queueChecked, userConfirmed;
    const diagnosed = () => queueSeen && jobSeen;
    const list = rows => rows.map(row => Object.entries(row).map(([k,v]) => k.padEnd(13) + ' : ' + v).join('\n')).join('\n\n');
    const grid = (head, widths, rows) => [head, widths.map(n => '-'.repeat(n-1)), ...rows]
        .map(row => row.map((v,i) => String(v).padEnd(widths[i])).join('').trimEnd()).join('\n');
    const error = (name, message, category = 'InvalidArgument') => name + ' : ' + message +
        '\n    + CategoryInfo          : ' + category;
    const unknownQueue = name => error(name, 'No MSFT_Printer objects found with property Name equal to the supplied value.', 'ObjectNotFound');
    const idError = (name,id) => error(name, 'No print job with ID ' + id + ' was found on ' + queue + '.', 'ObjectNotFound');

    function execute(line) {
        const tokens = words(line);
        if (!tokens) return "ParserError: The string is missing its closing quotation mark.";
        const name = tokens.shift();
        const verb = name.toLowerCase();
        const pipe = tokens.indexOf('|');
        let asList = false;
        if (pipe !== -1) {
            const format = tokens.splice(pipe).slice(1).join(' ').toLowerCase();
            asList = format === 'format-list' || format === 'fl' || format === 'fl *' || format === 'format-list *';
            if (!asList && !/^(ft|format-table)( -autosize)?$/.test(format)) return 'ParserError: Supported formatters are Format-List and Format-Table.';
        }

        if (verb === 'hostname' && !tokens.length) return 'PRINT-01';
        if (verb === 'whoami' && !tokens.length) return 'networks\\trainee';
        if (verb === 'get-service' || verb === 'gsv') {
            const p = powerShell(tokens,{name:'value'},'name');
            if (p.error) return error(name,p.error);
            if (p.name && p.name.toLowerCase() !== 'spooler') return error(name,'Cannot find any service with that service name.','ObjectNotFound');
            if (asList) return list([{Status:'Running',Name:'Spooler',DisplayName:'Print Spooler'}]);
            return 'Status   Name               DisplayName\n------   ----               -----------\nRunning  Spooler            Print Spooler';
        }
        if (verb === 'ping' || verb === 'ping.exe') {
            const p = powerShell(tokens,{n:'value',4:'switch',target:'value'},'target');
            if (p.error || !p.target || (p.n && !/^[1-4]$/.test(p.n))) return 'Usage: ping [-4] [-n count] target_name\nВ модели доступны от 1 до 4 запросов.';
            const count = Number(p.n || 4);
            if (p.target !== address) return 'Ping request could not find host ' + p.target + '.';
            return 'Pinging ' + address + ' with 32 bytes of data:\n' +
                Array(count).fill('Reply from ' + address + ': bytes=32 time<1ms TTL=64').join('\n') +
                '\n\nPing statistics for ' + address + ':\n    Packets: Sent = ' + count + ', Received = ' + count + ', Lost = 0 (0% loss)';
        }
        if (verb === 'test-netconnection' || verb === 'tnc') {
            const p = powerShell(tokens,{computername:'value',port:'value',informationlevel:'value'},'computername');
            if (p.error || !p.computername) return error(name,p.error || 'Specify ComputerName.');
            if (p.informationlevel && !/^(detailed|quiet)$/i.test(p.informationlevel)) return error(name,'InformationLevel must be Detailed or Quiet.');
            if (p.port && (!/^\d+$/.test(p.port) || Number(p.port)<1 || Number(p.port)>65535)) return error(name,'Port must be an integer between 1 and 65535.');
            const success = p.computername === address && (!p.port || Number(p.port) === 9100);
            if (p.informationlevel?.toLowerCase() === 'quiet') return success ? 'True' : 'False';
            return 'ComputerName     : ' + p.computername + '\nRemoteAddress    : ' + p.computername +
                (p.port ? '\nRemotePort       : ' + p.port + '\nTcpTestSucceeded : ' : '\nPingSucceeded    : ') + (success ? 'True' : 'False');
        }
        if (verb === 'get-printer') {
            const p = powerShell(tokens,{name:'value',computername:'value',full:'switch'},'name');
            if (p.error) return error(name,p.error);
            if (p.computername && p.computername.toUpperCase() !== 'PRINT-01') return error(name,'The requested print server is unavailable.','ResourceUnavailable');
            if (p.name && ![queue,'*','FIN-*'].includes(p.name.toUpperCase())) return unknownQueue(name);
            queueSeen = true;
            return asList || p.full ? list([{Name:queue,Type:'Local',DriverName:'Generic PCL6',PortName:'IP_'+address,PrinterStatus:'Normal',Shared:'True'}]) :
                grid(['Name','Type','DriverName','PortName'],[10,8,14,17],[[queue,'Local','Generic PCL6','IP_'+address]]);
        }
        if (['get-printjob','resume-printjob','restart-printjob','remove-printjob','suspend-printjob'].includes(verb)) {
            const read = verb === 'get-printjob';
            const allowed = {printername:'value',id:'value',computername:'value'};
            if (!read) allowed.whatif = 'switch';
            const p = powerShell(tokens,allowed,read ? 'printername' : ['printername','id']);
            if (p.error) return error(name,p.error);
            if (!p.printername) return error(name,'Missing mandatory parameter PrinterName.');
            if (p.computername && p.computername.toUpperCase() !== 'PRINT-01') return error(name,'The requested print server is unavailable.','ResourceUnavailable');
            if (p.printername.toUpperCase() !== queue) return unknownQueue(name);
            if (p.id && !/^\d+$/.test(p.id)) return error(name,"Cannot convert the value of ID to System.UInt32.");
            const id = p.id === undefined ? undefined : Number(p.id);
            const visible = jobs.filter(job => (!resumed || job.ID !== target) && (id === undefined || job.ID === id));
            if (read) {
                if (visible.some(job=>job.ID===target)) jobSeen = true;
                if (resumed && (id === undefined || id === target)) queueChecked = true;
                if (!visible.length && id !== undefined) return idError(name,id);
                return asList ? list(visible) : grid(['ID','DocumentName','UserName','JobStatus'],[5,16,16,12],
                    visible.map(j=>[j.ID,j.DocumentName,j.UserName,j.JobStatus]));
            }

            if (id === undefined) return error(name,'Missing mandatory parameter ID.');
            if (!visible.length) return idError(name,id);
            if (p.whatif) return 'What if: Performing the operation "' + name + '" on target "' + queue + ', job ' + id + '".';
            if (id !== target) return error(name,'Access is denied. This job is outside the approved request.','PermissionDenied');
            if (verb !== 'resume-printjob') return error(name,'This operation was not approved for the current request.','PermissionDenied');
            if (!ticket || !diagnosed()) return 'Сначала откройте паспорт и проверьте очередь и задание.';
            resumed = true;
            return '';
        }
        if (['help','get-help'].includes(verb)) return 'Откройте «Команды». Есть шаблоны проверки, форматирования и работы с заданием по ID.';
        return name + " : The term '" + name + "' is not recognized as the name of a cmdlet, function, script file, or operable program.";
    }

    const refresh = ITShiftModule4.setup({
        initialHost:'printer',prompts:{printer:'PS C:\\>'},execute,
        stages:()=>[ticket,diagnosed(),resumed,queueChecked && userConfirmed],
        completion:'Заявка закрыта. Анна получила все три страницы, проверка очереди завершена.',
        resetState() {
            ticket = queueSeen = jobSeen = resumed = queueChecked = userConfirmed = false;
            by('case-data').hidden = true;
            by('open-ticket').setAttribute('aria-expanded','false');
            by('print-result').textContent = '';
        }
    });
    by('open-ticket').addEventListener('click',()=>{
        ticket = true;
        by('case-data').hidden = false;
        by('open-ticket').setAttribute('aria-expanded','true');
        refresh();
    });
    by('check-print').addEventListener('click',()=>{
        userConfirmed = resumed;
        by('print-result').textContent = resumed ? 'Анна: «Да, все три страницы Budget-Q4.pdf у меня».':
            'Анна: «Мой документ пока не вышел. Жду распечатку».';
        refresh();
    });
})();