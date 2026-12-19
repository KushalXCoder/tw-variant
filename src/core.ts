/**
 * Apply a Tailwind variant prefix to each class in a string.
 * 
 * @param classes - Space-separated Tailwind classes (e.g., "bg-blue-500 text-white")
 * @param variant - Optional variant name. If not provided, classes are returned as-is
 * @returns Classes with variant prefix applied, or classes unchanged if no variant
 * 
 * @example
 * hv("bg-blue-500 text-white", "hover")
 * // "hover:bg-blue-500 hover:text-white"
 * 
 * @example
 * hv("ring-2 ring-offset-2", "focus")
 * // "focus:ring-2 focus:ring-offset-2"
 * 
 * @example
 * hv("px-4 py-2")  // no variant provided
 * // "px-4 py-2"
 */
export const hv = (classes: string, variant?: string): string => {
    const normalizedClasses = classes.trim();
    if (!normalizedClasses) return "";
    
    // Normalize spaces regardless of variant
    const tokens = normalizedClasses.split(/\s+/);
    
    if (!variant) return tokens.join(" ");
    
    const normalizedVariant = variant.trim();
    if (!normalizedVariant) return tokens.join(" ");
    
    return tokens
        .map(cl => applyVariant(cl, normalizedVariant))
        .join(" ")
}

/** Add a variant only when the class does not already start with it. */
export const applyVariant = (className: string, variant: string): string =>
    className.startsWith(`${variant}:`) ? className : `${variant}:${className}`;

export const normalizeVariant = (variant: string): string =>
    variant
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
        .replace(/_/g, "-")
        .toLowerCase();

export interface VariantConfig {
    [key: string]: string | VariantConfig | undefined;
    base?: string;
}

export const processTv = (config: VariantConfig): string => {
    const result: string[] = [];

    const visit = (group: Record<string, string | VariantConfig | undefined>, variants: string[] = []): void => {
        for (const [key, value] of Object.entries(group)) {
            if (value === undefined) continue;
            if (typeof value === "string") {
                const classes = value.trim().split(/\s+/).filter(Boolean);
                if (!variants.length && key === "base") {
                    result.push(...classes);
                } else {
                    const prefix = (key === "base" ? variants : [...variants, normalizeVariant(key)])
                        .filter(Boolean).join(":");
                    result.push(...classes.map(className => applyVariant(className, prefix)));
                }
            } else {
                const nextVariants = key === "base" && variants.length
                    ? variants
                    : [...variants, normalizeVariant(key)];
                visit(value, nextVariants);
            }
        }
    };

    visit(config);
    return result.join(" ");
};
