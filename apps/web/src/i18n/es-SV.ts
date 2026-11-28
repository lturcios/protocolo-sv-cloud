// Visible interface texts (Spanish, El Salvador). Never hardcode them in components (ADR-0007).
export const esSV = {
  app: {
    title: 'Protocolo SV Cloud',
    tagline: 'Redacción de instrumentos sobre papel protocolo y libro de protocolo en línea.',
    getStarted: 'Comenzar',
  },
} as const;

type Messages = typeof esSV;
type Leaves<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;

/** Returns the es-SV text for a dotted key, e.g. t('app.title'). */
export function t(key: MessageKey): string {
  let node: unknown = esSV;
  for (const part of key.split('.')) {
    node = (node as Record<string, unknown>)[part];
  }
  return node as string;
}
