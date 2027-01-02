// The little of sql.js that the import uses. It comes without types.
declare module 'sql.js' {
  export type SqlValue = string | number | Uint8Array | null;
  export interface Statement {
    bind(values?: SqlValue[]): boolean;
    step(): boolean;
    getAsObject(): Record<string, SqlValue>;
    free(): void;
  }
  export interface Database {
    prepare(sql: string): Statement;
    close(): void;
  }
  export interface SqlJs {
    Database: new (data: Uint8Array) => Database;
  }
  export default function initSqlJs(options?: {
    locateFile?: (file: string) => string;
  }): Promise<SqlJs>;
}
