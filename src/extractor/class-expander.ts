import { applyVariant, normalizeVariant } from '../core';
import type { ResolvedConfig } from './types';

export function collectClasses(config: ResolvedConfig, output: Set<string>, variants: string[] = []): void {
    for (const [name, value] of config) {
        if (typeof value === 'string') {
            addExpandedClasses(name, value, variants, output);
            continue;
        }

        if (value instanceof Map) {
            const nestedVariants = name === 'base' && variants.length > 0
                ? variants
                : [...variants, normalizeVariant(name)];
            collectClasses(value, output, nestedVariants);
        }
    }
}

function addExpandedClasses(name: string, value: string, variants: string[], output: Set<string>): void {
    const classNames = value.trim().split(/\s+/).filter(Boolean);
    if (name === 'base' && variants.length === 0) {
        for (const className of classNames) output.add(className);
        return;
    }

    const prefix = (name === 'base' ? variants : [...variants, normalizeVariant(name)])
        .filter(Boolean)
        .join(':');
    for (const className of classNames) output.add(applyVariant(className, prefix));
}
