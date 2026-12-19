import type { Token } from './types';

export function tokenize(source: string): Token[] {
    const tokens: Token[] = [];
    let index = 0;

    while (index < source.length) {
        const start = index;
        const character = source[index];

        if (/\s/.test(character)) {
            index++;
            continue;
        }

        if (source.startsWith('//', index)) {
            const newline = source.indexOf('\n', index + 2);
            index = newline === -1 ? source.length : newline + 1;
            continue;
        }

        if (source.startsWith('/*', index)) {
            const end = source.indexOf('*/', index + 2);
            index = end === -1 ? source.length : end + 2;
            continue;
        }

        if (character === '"' || character === "'" || character === '`') {
            const result = readStringToken(source, index);
            tokens.push(result.token);
            index = result.nextIndex;
            continue;
        }

        if (/[A-Za-z_$]/.test(character)) {
            index++;
            while (index < source.length && /[\w$]/.test(source[index])) index++;
            tokens.push({ kind: 'identifier', value: source.slice(start, index), offset: start });
            continue;
        }

        if (source.startsWith('...', index)) {
            tokens.push({ kind: 'punctuation', value: '...', offset: index });
            index += 3;
            continue;
        }

        tokens.push({ kind: 'punctuation', value: character, offset: index });
        index++;
    }

    return tokens;
}

function readStringToken(source: string, start: number): { token: Token; nextIndex: number } {
    const quote = source[start];
    let value = '';
    let dynamic = false;
    let index = start + 1;

    while (index < source.length) {
        const character = source[index++];

        if (character === '\\' && index < source.length) {
            value += character + source[index++];
            continue;
        }

        if (quote === '`' && character === '$' && source[index] === '{') dynamic = true;
        if (character === quote) break;
        value += character;
    }

    value = value.replace(/\\([\\'"`])/g, '$1');
    return {
        token: { kind: dynamic ? 'dynamic' : 'string', value, offset: start },
        nextIndex: index,
    };
}
