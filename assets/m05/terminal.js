(() => {
    'use strict';
    function words(line) {
        const args = [];
        let end = 0;
        for (const match of line.matchAll(/"([^"]*)"|'([^']*)'|([^\s"'|]+)|(\|)/g)) {
            if (line.slice(end, match.index).trim()) return null;
            args.push(match[1] ?? match[2] ?? match[3] ?? match[4]);
            end = match.index + match[0].length;
        }
        return line.slice(end).trim() ? null : args;
    }

    function powerShell(args, allowed, position) {
        const result = {};
        for (let i = 0; i < args.length; i++) {
            const arg = args[i];
            const named = arg.startsWith('-');
            const name = named ? arg.substring(1).toLowerCase() :
                [position].flat().find(key => key && !Object.hasOwn(result,key));
            if (!name || !Object.hasOwn(allowed,name)) return {error:'A parameter cannot be found that matches argument ' + arg + '.'};
            if (Object.hasOwn(result,name)) return {error:'Cannot bind parameter because parameter ' + name + ' is specified more than once.'};
            const value = named ? (allowed[name] === 'switch' ? true : args[++i]) : arg;
            if (value === undefined || (typeof value === 'string' && value.startsWith('-'))) {
                return {error:"Missing an argument for parameter '" + name + "'."};
            }
            result[name] = value;
        }
        return result;
    }

    window.ITShiftTerminal = {words, powerShell};
})();