import fs from 'fs';
import path from 'path';
import type {
    ConfigObject,
    ConfigReference,
    ConfigValue,
    ParsedModule,
    ResolvedConfig,
    ResolvedValue,
    Token,
    UnsupportedReporter,
} from './types';
import { tokenize } from './tokenizer';

const SOURCE_EXTENSIONS = ['ts', 'tsx', 'js', 'jsx', 'mts', 'cts', 'mjs', 'cjs'];

export function parseConfigObject(
    tokens: Token[],
    cursor: { index: number },
    reportUnsupported: UnsupportedReporter,
): ConfigObject | undefined {
    if (tokens[cursor.index]?.value !== '{') return undefined;
    cursor.index++;

    const config: ConfigObject = { kind: 'object', entries: [] };
    while (cursor.index < tokens.length && tokens[cursor.index].value !== '}') {
        const token = tokens[cursor.index];

        if (token.value === ',') {
            cursor.index++;
        } else if (token.value === '...') {
            parseSpread(tokens, cursor, config, reportUnsupported);
        } else {
            parseProperty(tokens, cursor, config, reportUnsupported);
        }
    }

    if (tokens[cursor.index]?.value === '}') cursor.index++;
    return config;
}

export function parseModule(file: string, cache: Map<string, ParsedModule>): ParsedModule {
    const absoluteFile = path.resolve(file);
    const cached = cache.get(absoluteFile);
    if (cached) return cached;

    const tokens = tokenize(fs.readFileSync(absoluteFile, 'utf8'));
    const module: ParsedModule = {
        file: absoluteFile,
        imports: new Map(),
        declarations: new Map(),
    };
    cache.set(absoluteFile, module);

    parseImports(tokens, module);
    parseDeclarations(tokens, module);
    return module;
}

export function resolveConfigValue(
    value: ConfigValue,
    module: ParsedModule,
    cache: Map<string, ParsedModule>,
    resolving = new Set<string>(),
): ResolvedValue {
    if (value === undefined || typeof value === 'string') return value;
    if (isReference(value)) return resolveReference(value, module, cache, resolving);

    const resolved: ResolvedConfig = new Map();
    for (const entry of value.entries) {
        if (entry.kind === 'spread') {
            const spreadValue = resolveReference(entry.reference, module, cache, resolving);
            if (spreadValue instanceof Map) {
                for (const [name, propertyValue] of spreadValue) resolved.set(name, propertyValue);
            }
            continue;
        }

        resolved.set(entry.name, resolveConfigValue(entry.value, module, cache, resolving));
    }
    return resolved;
}

export function reportUnsupportedValues(tokens: Token[], file: string): void {
    for (const token of tokens) {
        console.warn(`[tw-variant] Skipped non-static config value in ${file}:${token.offset}`);
    }
}

function parseSpread(
    tokens: Token[],
    cursor: { index: number },
    config: ConfigObject,
    reportUnsupported: UnsupportedReporter,
): void {
    const spreadToken = tokens[cursor.index++];
    const target = tokens[cursor.index];

    if (target?.kind === 'identifier') {
        config.entries.push({
            kind: 'spread',
            reference: { kind: 'reference', name: target.value },
        });
        cursor.index++;
        return;
    }

    reportUnsupported(spreadToken);
    skipExpression(tokens, cursor);
}

function parseProperty(
    tokens: Token[],
    cursor: { index: number },
    config: ConfigObject,
    reportUnsupported: UnsupportedReporter,
): void {
    const key = tokens[cursor.index++];
    if (key.kind !== 'identifier' && key.kind !== 'string') {
        reportUnsupported(key);
        skipExpression(tokens, cursor);
        return;
    }

    if (tokens[cursor.index]?.value !== ':') {
        reportUnsupported(key);
        skipExpression(tokens, cursor);
        return;
    }
    cursor.index++;

    const valueToken = tokens[cursor.index];
    let value: ConfigValue;
    if (valueToken?.kind === 'string') {
        value = valueToken.value;
        cursor.index++;
    } else if (valueToken?.value === '{') {
        value = parseConfigObject(tokens, cursor, reportUnsupported);
    } else if (valueToken?.kind === 'identifier') {
        value = { kind: 'reference', name: valueToken.value };
        cursor.index++;
    } else {
        if (valueToken) reportUnsupported(valueToken);
        skipExpression(tokens, cursor);
    }

    config.entries.push({ kind: 'property', name: key.value, value });
    if (tokens[cursor.index]?.value === ',') cursor.index++;
}

function skipExpression(tokens: Token[], cursor: { index: number }): void {
    const closingTokens: string[] = [];
    while (cursor.index < tokens.length) {
        const value = tokens[cursor.index].value;
        if (closingTokens.length === 0 && (value === ',' || value === '}')) return;

        if (value === '(') closingTokens.push(')');
        else if (value === '[') closingTokens.push(']');
        else if (value === '{') closingTokens.push('}');
        else if (closingTokens[closingTokens.length - 1] === value) closingTokens.pop();
        cursor.index++;
    }
}

function parseImports(tokens: Token[], module: ParsedModule): void {
    for (let index = 0; index < tokens.length; index++) {
        if (tokens[index].value !== 'import' || tokens[index + 1]?.value === '(') continue;
        const parsed = parseImportDeclaration(tokens, index);
        if (!parsed) continue;

        const importedFile = resolveImportPath(module.file, parsed.specifier);
        if (!importedFile) continue;
        for (const [localName, importedName] of parsed.bindings) {
            module.imports.set(localName, { file: importedFile, importedName });
        }
    }
}

function parseImportDeclaration(
    tokens: Token[],
    start: number,
): { bindings: Array<[string, string]>; specifier: string } | undefined {
    let index = start + 1;
    if (tokens[index]?.value === 'type') index++;

    const bindings: Array<[string, string]> = [];
    if (tokens[index]?.value === '{') {
        index = parseNamedImports(tokens, index + 1, bindings);
    } else if (tokens[index]?.kind === 'identifier') {
        bindings.push([tokens[index].value, 'default']);
        index++;
    }

    while (index < tokens.length && tokens[index].value !== 'from' && tokens[index].value !== ';') index++;
    const specifier = tokens[index]?.value === 'from' ? tokens[index + 1] : undefined;
    if (specifier?.kind !== 'string') return undefined;
    return { bindings, specifier: specifier.value };
}

function parseNamedImports(tokens: Token[], start: number, bindings: Array<[string, string]>): number {
    let index = start;
    while (index < tokens.length && tokens[index].value !== '}') {
        if (tokens[index].value === ',' || tokens[index].value === 'type') {
            index++;
            continue;
        }
        if (tokens[index].kind !== 'identifier') {
            index++;
            continue;
        }

        const importedName = tokens[index++].value;
        let localName = importedName;
        if (tokens[index]?.value === 'as' && tokens[index + 1]?.kind === 'identifier') {
            localName = tokens[index + 1].value;
            index += 2;
        }
        bindings.push([localName, importedName]);
    }
    return tokens[index]?.value === '}' ? index + 1 : index;
}

function parseDeclarations(tokens: Token[], module: ParsedModule): void {
    for (let index = 0; index < tokens.length - 3; index++) {
        if (!['const', 'let', 'var'].includes(tokens[index].value)) continue;
        if (tokens[index + 1]?.kind !== 'identifier' || tokens[index + 2]?.value !== '=') continue;

        const name = tokens[index + 1].value;
        const initializer = tokens[index + 3];
        if (initializer?.value === '{') {
            const unsupported: Token[] = [];
            const config = parseConfigObject(tokens, { index: index + 3 }, token => unsupported.push(token));
            if (config) module.declarations.set(name, config);
            reportUnsupportedValues(unsupported, module.file);
        } else if (initializer?.kind === 'identifier') {
            module.declarations.set(name, { kind: 'reference', name: initializer.value });
        } else if (initializer?.kind === 'string') {
            module.declarations.set(name, initializer.value);
        }
    }
}

function resolveImportPath(fromFile: string, specifier: string): string | undefined {
    if (!specifier.startsWith('.')) return undefined;

    const basePath = path.resolve(path.dirname(fromFile), specifier);
    const extensionlessPath = basePath.replace(/\.(?:ts|tsx|js|jsx|mts|cts|mjs|cjs)$/, '');
    const candidates = [
        basePath,
        ...SOURCE_EXTENSIONS.map(extension => `${extensionlessPath}.${extension}`),
        ...SOURCE_EXTENSIONS.map(extension => path.join(basePath, `index.${extension}`)),
    ];

    return candidates.find(candidate => {
        try {
            return fs.statSync(candidate).isFile();
        } catch {
            return false;
        }
    });
}

function resolveReference(
    reference: ConfigReference,
    module: ParsedModule,
    cache: Map<string, ParsedModule>,
    resolving: Set<string>,
): ResolvedValue {
    const localId = `${module.file}#${reference.name}`;
    if (resolving.has(localId)) return undefined;

    const nextResolving = new Set(resolving).add(localId);
    const localValue = module.declarations.get(reference.name);
    if (localValue !== undefined) {
        return resolveConfigValue(localValue, module, cache, nextResolving);
    }

    const binding = module.imports.get(reference.name);
    if (!binding) return undefined;

    const importedId = `${binding.file}#${binding.importedName}`;
    if (nextResolving.has(importedId)) return undefined;

    const importedModule = parseModule(binding.file, cache);
    const importedValue = importedModule.declarations.get(binding.importedName);
    return resolveConfigValue(importedValue, importedModule, cache, new Set(nextResolving).add(importedId));
}

function isReference(value: ConfigReference | ConfigObject): value is ConfigReference {
    return value.kind === 'reference';
}
