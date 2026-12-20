(() => {
    'use strict';
    const byId = id => document.getElementById(id);
    const grant = 'GG_FIN_REPORTS_RO';
    const readWrite = 'GG_FIN_REPORTS_RW';
    const share = '\\\\fs-01\\financereports';
    let member, session, checked, evidence;

    function execute(command, host) {
        const input = command.toLowerCase().replace(/["']/g, '');
        if (input === 'help') return 'Во вкладке «Команды» есть примеры для каждого сеанса.';
        if (input === 'whoami') return host === 'client' ? 'networks\\anna' : 'networks\\helpdesk';
        if (host === 'client') {
            if (input === 'whoami /groups') return 'NETWORKS\\Domain Users' + (session ? '\nNETWORKS\\' + grant : '');
            if (input === 'dir ' + share || input === 'get-childitem ' + share) {
                return session ? 'Отчёт-месяц.xlsx\nСводка.pdf' : 'Access is denied. Проверьте согласованные права и текущий сеанс.';
            }
            return 'Эта команда недоступна в сеансе Анны. Для проверок AD, SMB и NTFS выберите «Администрирование».';
        }
        if (/^get-aduser (?:-identity )?anna$/.test(input)) {
            return 'SamAccountName : anna\nEnabled        : True\nDepartment     : Finance';
        }
        if (/^get-adprincipalgroupmembership (?:-identity )?anna$/.test(input)) {
            evidence.add('groups');
            return 'Name\n----\nDomain Users' + (member ? '\n' + grant : '');
        }
        if (/^get-smbshareaccess (?:-name )?financereports$/.test(input)) {
            evidence.add('smb');
            return 'AccountName                 AccessControlType AccessRight\nNETWORKS\\' + grant +
                '   Allow             Read\nNETWORKS\\' + readWrite + '   Allow             Change';
        }
        if (input === 'icacls d:\\shares\\financereports') {
            evidence.add('ntfs');
            return 'D:\\Shares\\FinanceReports\nNETWORKS\\' + grant + ':(OI)(CI)(RX)\nNETWORKS\\' +
                readWrite + ':(OI)(CI)(M)\n\nRX — чтение и выполнение; M — изменение.';
        }
        return 'Команда или параметры не поддерживаются в этой модели. Сверьте справочник и паспорт заявки.';
    }

    const refresh = ITShiftModule4.setup({
        initialHost: 'client',
        prompts: {client: 'PS WS-012>', admin: 'PS FS-01>'},
        execute,
        stages: () => [evidence.size === 3, member, session, checked],
        completion: 'Заявка закрыта. Анна может читать отчёты, право записи не выдано.',
        resetState() {
            member = false;
            session = false;
            checked = false;
            evidence = new Set();
            byId('grant-form').reset();
            for (const id of ['grant-result','session-result','access-result']) byId(id).textContent = '';
        }
    });
    byId('grant-form').addEventListener('submit', event => {
        event.preventDefault();
        if (byId('group').value !== grant) {
            byId('grant-result').textContent = 'Назначение не применено. Сверьте согласованное действие с матрицей доступа.';
            return;
        }
        if (member) {
            byId('grant-result').textContent = 'Анна уже входит в согласованную группу.';
            return;
        }
        member = true;
        byId('grant-result').textContent = 'Членство изменено в каталоге. В действующем сеансе Анны ещё прежний набор групп.';
        refresh();
    });
    byId('renew-session').addEventListener('click', () => {
        session = member;
        byId('session-result').textContent = session ?
            'Новый сеанс Анны использует обновлённый набор групп.' : 'Сеанс обновлён. Согласованная группа в каталоге пока не назначена.';
        refresh();
    });
    byId('check-access').addEventListener('click', () => {
        checked = session;
        byId('access-result').textContent = checked ?
            'Чтение отчётов разрешено. Создание файлов запрещено. Пробный файл не создавался.' :
            'Чтение пока запрещено. Сверьте членство в каталоге и группы действующего сеанса.';
        refresh();
    });
})();

