import fs from 'fs';
import path from 'path';
import { glob } from 'glob';
import { collectClasses } from './extractor/class-expander';
import { parseConfigObject, parseModule, reportUnsupportedValues, resolveConfigValue } from './extractor/config-reader';
import { tokenize } from './extractor/tokenizer';
import type { ConfigValue, ParsedModule, Token } from './extractor/types';

const SOURCE_GLOB = '**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}';
const GENERATED_FILE = '.tw-variant-generated.txt';
const IGNORED_PATHS = ['**/node_modules/**', '**/dist/**', '**/.next/**', '**/.git/**'];

function extractTvClasses(source: string, file: string, moduleCache: Map<string, ParsedModule>): Set<string> {
    const tokens = tokenize(source);
    const module = parseModule(file, moduleCache);
    const classes = new Set<string>();

    for (let index = 0; index < tokens.length - 2; index++) {
        if (!isTvCall(tokens, index)) continue;

        const unsupported: Token[] = [];
        const config = parseTvConfig(tokens, index + 2, file, unsupported);
        if (config === undefined) continue;

        const resolvedConfig = resolveConfigValue(config, module, moduleCache);
        if (resolvedConfig instanceof Map) {
            collectClasses(resolvedConfig, classes);
        } else {
            console.warn(`[tw-variant] Could not resolve tv() config in ${file}:${tokens[index].offset}`);
        }
        reportUnsupportedValues(unsupported, file);
    }

    return classes;
}

function isTvCall(tokens: Token[], index: number): boolean {
    return tokens[index].kind === 'identifier' &&
        tokens[index].value === 'tv' &&
        tokens[index + 1]?.value === '(' &&
        tokens[index - 1]?.value !== 'function';
}

function parseTvConfig(
    tokens: Token[],
    configIndex: number,
    file: string,
    unsupported: Token[],
): ConfigValue | undefined {
    const configToken = tokens[configIndex];
    if (configToken?.value === '{') {
        return parseConfigObject(tokens, { index: configIndex }, token => unsupported.push(token));
    }
    if (configToken?.kind === 'identifier') {
        return { kind: 'reference', name: configToken.value };
    }

    console.warn(`[tw-variant] Skipped non-static tv() config in ${file}:${configToken?.offset ?? 'unknown'}`);
    return undefined;
}

export function runExtractor(): void {
    const projectRoot = process.cwd();
    const outputFile = path.resolve(projectRoot, GENERATED_FILE);
    const sourceFiles = glob.sync(SOURCE_GLOB, {
        cwd: projectRoot,
        absolute: true,
        ignore: IGNORED_PATHS,
    });
    const moduleCache = new Map<string, ParsedModule>();
    const classNames = new Set<string>();

    for (const sourceFile of sourceFiles) {
        const source = fs.readFileSync(sourceFile, 'utf8');
        const extractedClasses = extractTvClasses(source, sourceFile, moduleCache);
        for (const className of extractedClasses) classNames.add(className);
    }

    fs.writeFileSync(outputFile, Array.from(classNames).join('\n'));
}
