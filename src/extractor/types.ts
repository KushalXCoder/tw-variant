export type TokenKind = 'identifier' | 'string' | 'dynamic' | 'punctuation';

export interface Token {
    kind: TokenKind;
    value: string;
    offset: number;
}

export interface ConfigReference {
    kind: 'reference';
    name: string;
}

export interface ConfigObject {
    kind: 'object';
    entries: ConfigEntry[];
}

export type ConfigValue = string | ConfigReference | ConfigObject | undefined;

export type ConfigEntry =
    | { kind: 'property'; name: string; value: ConfigValue }
    | { kind: 'spread'; reference: ConfigReference };

export interface ImportBinding {
    file: string;
    importedName: string;
}

export interface ParsedModule {
    file: string;
    imports: Map<string, ImportBinding>;
    declarations: Map<string, ConfigValue>;
}

export type ResolvedValue = string | ResolvedConfig | undefined;
export type ResolvedConfig = Map<string, ResolvedValue>;
export type UnsupportedReporter = (token: Token) => void;
