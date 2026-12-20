(() => {
    'use strict';
    const byId = id => document.getElementById(id);
    function setup({initialHost, prompts, execute, stages, resetState, completion}) {
        const route = ITShiftRoute.mount(byId('route'));
        const terminals = new Map();
        const field = byId('cmd');
        const output = byId('output');
        let host;
        function refresh() {
            const status = stages();
            const closed = status.filter(Boolean).length;
            route.update(status);
            byId('progress').value = closed;
            byId('progress-text').textContent = 'Закрыто этапов: ' + closed + ' из ' + status.length + '.';
            const ticket = byId('ticket');
            ticket.textContent = closed === status.length ? completion : '';
            ticket.className = closed === status.length ? 'ok' : '';
        }
        function showHost(key) {
            host = key;
            if (!terminals.has(key)) terminals.set(key, {log:'', commands:[], cursor:0});
            byId('prompt').textContent = prompts[key];
            output.textContent = terminals.get(key).log || 'Введите команду. Справочник доступен во вкладке «Команды».';
            output.scrollTop = output.scrollHeight;
            field.value = '';
            document.querySelectorAll('[data-host]').forEach(button => button.setAttribute('aria-selected', String(button.dataset.host === key)));
        }
        const tabs = [...document.querySelectorAll('[data-tab]')];
        tabs.forEach(button => button.addEventListener('click', () => {
            tabs.forEach(tab => {
                tab.setAttribute('aria-selected', String(tab === button));
                byId(tab.dataset.tab).hidden = tab !== button;
            });
        }));
        document.querySelectorAll('[data-host]').forEach(button => button.addEventListener('click', () => showHost(button.dataset.host)));
        byId('terminal-form').addEventListener('submit', event => {
            event.preventDefault();
            const command = field.value.trim().replace(/\s+/g,' ');
            if (!command) return;
            const session = terminals.get(host);
            session.commands.push(command);
            session.cursor = session.commands.length;
            if (['cls','clear'].includes(command.toLowerCase())) {
                session.log = '';
            } else {
                session.log += prompts[host] + ' ' + command + '\n' + execute(command, host) + '\n\n';
            }
            output.textContent = session.log;
            output.scrollTop = output.scrollHeight;
            field.value = '';
            field.focus();
            refresh();
        });
        field.addEventListener('keydown', event => {
            if (!['ArrowUp','ArrowDown'].includes(event.key)) return;
            event.preventDefault();
            const session = terminals.get(host);
            session.cursor = Math.max(0, Math.min(session.commands.length, session.cursor + (event.key === 'ArrowUp' ? -1 : 1)));
            field.value = session.commands[session.cursor] || '';
        });
        function reset() {
            resetState();
            terminals.clear();
            route.reset();
            showHost(initialHost);
            tabs[0].click();
            refresh();
        }
        byId('reset').addEventListener('click', reset);
        reset();
        return refresh;
    }
    window.ITShiftModule4 = {setup};
})();

