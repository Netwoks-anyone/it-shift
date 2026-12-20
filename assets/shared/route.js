(() => {
    'use strict';
    function mount(root, descriptions) {
        if (descriptions) {
            for (const [index, [title, description]] of descriptions.entries()) {
                const details = document.createElement('details');
                const summary = document.createElement('summary');
                summary.textContent = (index + 1) + '. ' + title;
                summary.append(document.createElement('small'));
                const body = document.createElement('div');
                body.textContent = description;
                details.append(summary, body);
                root.append(details);
            }
        }
        const stages = [...root.querySelectorAll(':scope > details')];
        function reset() {
            stages.forEach((stage, index) => {
                stage.open = index === 0;
                delete stage.dataset.state;
            });
        }
        function update(statuses) {
            let advanced = false;
            stages.forEach((stage, index) => {
                const status = statuses[index];
                const state = status === true ? 'done' : status || 'pending';
                const previous = stage.dataset.state;
                if (state === 'done' && previous !== 'done') {
                    stage.open = false;
                    advanced = true;
                } else if (state !== 'done' && previous === 'done') {
                    stage.open = true;
                }
                stage.dataset.state = state;
                stage.querySelector('summary small').textContent =
                    state === 'done' ? '✓ Закрыт' : state === 'retry' ? 'Нужна проверка' : 'Открыт';
            });
            if (advanced) {
                const next = stages.find(stage => stage.dataset.state !== 'done');
                if (next) next.open = true;
            }
        }
        reset();
        return {update, reset};
    }
    window.ITShiftRoute = {mount};
})();

